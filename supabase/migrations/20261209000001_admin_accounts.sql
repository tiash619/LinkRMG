-- LinkRMG Primary Admin Provisioning & Cleanup
-- Migration: 20261209000001_admin_accounts.sql
-- Removes legacy demo admin records and configures rokov/tiash primary admin enforcement.

-- 1. Remove any legacy demo admin profile record
DELETE FROM public.profiles WHERE lower(email) = 'admin@linkrmg.com';

-- 2. Helper functions for designated LinkRMG administrators
CREATE OR REPLACE FUNCTION public.is_designated_admin_email(target_email TEXT)
RETURNS BOOLEAN
LANGUAGE sql
IMMUTABLE
AS $$
    SELECT lower(trim(coalesce(target_email, ''))) IN (
        'rokyislam2001@gmail.com',
        'mtiash6@gmail.com'
    );
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE id = auth.uid()
          AND role = 'admin'
          AND account_status = 'active'
    );
$$;

-- 3. Enforce role & status integrity on public.profiles writes
CREATE OR REPLACE FUNCTION public.enforce_profile_role_on_write()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF public.is_designated_admin_email(NEW.email) THEN
        NEW.role := 'admin';
        NEW.account_status := 'active';
    ELSIF TG_OP = 'INSERT' AND NEW.role = 'admin' AND NOT public.is_admin() THEN
        RAISE EXCEPTION 'Only designated administrators can be assigned the admin role.';
    ELSIF TG_OP = 'UPDATE' AND NEW.role = 'admin' AND OLD.role IS DISTINCT FROM 'admin' AND NOT public.is_admin() THEN
        RAISE EXCEPTION 'Only an existing administrator can grant the admin role.';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_profile_role_on_write ON public.profiles;
CREATE TRIGGER trg_enforce_profile_role_on_write
    BEFORE INSERT OR UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.enforce_profile_role_on_write();

-- 4. Automatically provision/promote primary admin accounts when they exist or register in auth.users
CREATE OR REPLACE FUNCTION public.handle_auth_user_admin_sync()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    resolved_name TEXT;
BEGIN
    IF public.is_designated_admin_email(NEW.email) THEN
        resolved_name := coalesce(
            nullif(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
            CASE lower(trim(NEW.email))
                WHEN 'rokyislam2001@gmail.com' THEN 'Roky Islam'
                WHEN 'mtiash6@gmail.com' THEN 'M. Tiash'
                ELSE split_part(NEW.email, '@', 1)
            END
        );

        INSERT INTO public.profiles (id, email, full_name, role, company_name, account_status)
        VALUES (
            NEW.id,
            lower(trim(NEW.email)),
            resolved_name,
            'admin',
            'LinkRMG Platform Administration',
            'active'
        )
        ON CONFLICT (id) DO UPDATE
        SET email = EXCLUDED.email,
            role = 'admin',
            account_status = 'active',
            updated_at = timezone('utc'::text, now());
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_auth_user_admin_sync ON auth.users;
CREATE TRIGGER trg_auth_user_admin_sync
    AFTER INSERT OR UPDATE OF email ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_auth_user_admin_sync();

-- 5. Backfill existing Supabase auth users if either primary admin already signed up
INSERT INTO public.profiles (id, email, full_name, role, company_name, account_status)
SELECT
    u.id,
    lower(trim(u.email)),
    coalesce(
        nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''),
        CASE lower(trim(u.email))
            WHEN 'rokyislam2001@gmail.com' THEN 'Roky Islam'
            WHEN 'mtiash6@gmail.com' THEN 'M. Tiash'
            ELSE split_part(u.email, '@', 1)
        END
    ),
    'admin',
    'LinkRMG Platform Administration',
    'active'
FROM auth.users u
WHERE public.is_designated_admin_email(u.email)
ON CONFLICT (id) DO UPDATE
SET email = EXCLUDED.email,
    role = 'admin',
    account_status = 'active',
    updated_at = timezone('utc'::text, now());

-- 6. Admin RLS policies for platform governance tables
DROP POLICY IF EXISTS "Admins can update any profile" ON public.profiles;
CREATE POLICY "Admins can update any profile" ON public.profiles
    FOR UPDATE USING (public.is_admin());

DROP POLICY IF EXISTS "Suppliers viewable by all if verified or owner or admin" ON public.suppliers;
CREATE POLICY "Suppliers viewable by all if verified or owner or admin" ON public.suppliers
    FOR SELECT USING (verification_status = 'verified' OR auth.uid() = owner_id OR public.is_admin());

DROP POLICY IF EXISTS "Admins can update any supplier" ON public.suppliers;
CREATE POLICY "Admins can update any supplier" ON public.suppliers
    FOR UPDATE USING (auth.uid() = owner_id OR public.is_admin());

DROP POLICY IF EXISTS "Admins can manage RFQs" ON public.buyer_requests;
CREATE POLICY "Admins can manage RFQs" ON public.buyer_requests
    FOR ALL USING (auth.uid() = buyer_id OR public.is_admin());

DROP POLICY IF EXISTS "Admins can manage jobs" ON public.jobs;
CREATE POLICY "Admins can manage jobs" ON public.jobs
    FOR ALL USING (auth.uid() = employer_id OR public.is_admin());

DROP POLICY IF EXISTS "Admins can view and insert audit logs" ON public.audit_logs;
CREATE POLICY "Admins can view and insert audit logs" ON public.audit_logs
    FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
