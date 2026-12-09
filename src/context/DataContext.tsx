import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import {
  Factory,
  Supplier,
  SupplierProduct,
  BuyerRequest,
  Quotation,
  Inquiry,
  Job,
  JobApplication,
  NotificationItem,
  VerificationStatus,
  AuditLog,
  IndustryInsight,
} from '../types';
import { StorageRepository } from '../lib/storage';
import { ApiClient } from '../lib/api';
import { useAuth } from './AuthContext';

interface DataContextType {
  factories: Factory[];
  suppliers: Supplier[];
  buyerRequests: BuyerRequest[];
  quotations: Quotation[];
  inquiries: Inquiry[];
  jobs: Job[];
  applications: JobApplication[];
  notifications: NotificationItem[];
  savedFactoryIds: string[];
  compareFactoryIds: string[];
  auditLogs: AuditLog[];
  insights: IndustryInsight[];
  isDbConnected: boolean;

  // Factory actions
  addFactory: (factory: Omit<Factory, 'id' | 'createdAt' | 'updatedAt'>) => Factory;
  saveFactoryWizard: (factory: Factory, isNew: boolean) => Promise<{ ok: boolean; factory?: Factory; error?: string }>;
  updateFactory: (factory: Factory) => void;
  updateFactoryVerification: (factoryId: string, status: VerificationStatus, auditNote?: string) => void;
  verifyCertification: (factoryId: string, certId: string, status: VerificationStatus, remarks?: string) => Promise<void>;
  verifyFactoryDocument: (factoryId: string, docId: string, status: VerificationStatus, remarks?: string) => Promise<void>;
  refreshData: () => Promise<void>;

  // Supplier actions
  addSupplier: (supplier: Omit<Supplier, 'id' | 'createdAt'>) => Supplier;
  addSupplierProduct: (supplierId: string, product: Omit<SupplierProduct, 'id' | 'supplierId'>) => SupplierProduct;
  updateSupplierVerification: (supplierId: string, status: VerificationStatus, auditNote?: string) => void;

  // RFQ actions
  submitRFQ: (rfq: Omit<BuyerRequest, 'id' | 'createdAt' | 'quotationCount'>) => BuyerRequest;
  updateRfqStatus: (rfqId: string, status: BuyerRequest['status']) => void;
  submitQuotation: (quote: Omit<Quotation, 'id' | 'createdAt' | 'status'>) => Quotation;
  updateQuotationStatus: (quoteId: string, status: Quotation['status']) => void;

  // Inquiry actions
  sendInquiry: (inquiry: Omit<Inquiry, 'id' | 'createdAt' | 'status'>) => Inquiry;
  updateInquiryStatus: (inquiryId: string, status: Inquiry['status']) => void;

  // Saved & Compare
  toggleSaveFactory: (factoryId: string) => void;
  toggleCompareFactory: (factoryId: string) => boolean;
  clearComparison: () => void;

  // Jobs
  postJob: (job: Omit<Job, 'id' | 'createdAt' | 'status'>) => Job;
  updateJobStatus: (jobId: string, status: Job['status']) => void;
  applyForJob: (application: Omit<JobApplication, 'id' | 'createdAt' | 'status'>) => JobApplication;

  // Notifications
  markNotificationRead: (notificationId: string) => void;

  // Admin / Reset
  appendAuditLog: (log: AuditLog) => void;
  resetToInitialData: () => void;
}

const DataContext = createContext<DataContextType | undefined>(undefined);

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser } = useAuth();

  const [factories, setFactories] = useState<Factory[]>(() => StorageRepository.getFactories());
  const [suppliers, setSuppliers] = useState<Supplier[]>(() => StorageRepository.getSuppliers());
  const [buyerRequests, setBuyerRequests] = useState<BuyerRequest[]>(() => StorageRepository.getRFQs());
  const [quotations, setQuotations] = useState<Quotation[]>(() => StorageRepository.getQuotations());
  const [inquiries, setInquiries] = useState<Inquiry[]>(() => StorageRepository.getInquiries());
  const [jobs, setJobs] = useState<Job[]>(() => StorageRepository.getJobs());
  const [applications, setApplications] = useState<JobApplication[]>(() => StorageRepository.getApplications());
  const [notifications, setNotifications] = useState<NotificationItem[]>(() => StorageRepository.getNotifications());
  const [savedFactoryIds, setSavedFactoryIds] = useState<string[]>([]);
  const [compareFactoryIds, setCompareFactoryIds] = useState<string[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(() => StorageRepository.getAuditLogs());
  const [insights, setInsights] = useState<IndustryInsight[]>(() => StorageRepository.getInsights());
  const [isDbConnected, setIsDbConnected] = useState<boolean>(false);

  const factoryUpdateTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const refreshData = async () => {
    try {
      const data = await ApiClient.getBootstrap(currentUser?.id);
      setIsDbConnected(true);
      setFactories(data.factories);
      setSuppliers(data.suppliers);
      setBuyerRequests(data.buyerRequests);
      setQuotations(data.quotations);
      setInquiries(data.inquiries);
      setJobs(data.jobs);
      setApplications(data.applications);
      setNotifications(data.notifications);
      setAuditLogs(data.auditLogs);
      setInsights(data.insights);
      if (currentUser) {
        setSavedFactoryIds(data.savedFactoryIds);
      }

      StorageRepository.saveFactories(data.factories);
      StorageRepository.saveSuppliers(data.suppliers);
      StorageRepository.saveRFQs(data.buyerRequests);
      StorageRepository.saveQuotations(data.quotations);
      StorageRepository.saveInquiries(data.inquiries);
      StorageRepository.saveJobs(data.jobs);
      StorageRepository.saveApplications(data.applications);
      StorageRepository.saveNotifications(data.notifications);
    } catch {
      setIsDbConnected(false);
    }
  };

  // Bootstrap all data from SQLite API on mount and whenever user/role changes (for RBAC views)
  useEffect(() => {
    let active = true;
    ApiClient.getBootstrap(currentUser?.id)
      .then((data) => {
        if (!active) return;
        setIsDbConnected(true);
        setFactories(data.factories);
        setSuppliers(data.suppliers);
        setBuyerRequests(data.buyerRequests);
        setQuotations(data.quotations);
        setInquiries(data.inquiries);
        setJobs(data.jobs);
        setApplications(data.applications);
        setNotifications(data.notifications);
        setAuditLogs(data.auditLogs);
        setInsights(data.insights);
        if (currentUser) {
          setSavedFactoryIds(data.savedFactoryIds);
        }

        StorageRepository.saveFactories(data.factories);
        StorageRepository.saveSuppliers(data.suppliers);
        StorageRepository.saveRFQs(data.buyerRequests);
        StorageRepository.saveQuotations(data.quotations);
        StorageRepository.saveInquiries(data.inquiries);
        StorageRepository.saveJobs(data.jobs);
        StorageRepository.saveApplications(data.applications);
        StorageRepository.saveNotifications(data.notifications);
      })
      .catch(() => {
        if (active) setIsDbConnected(false);
      });

    return () => {
      active = false;
    };
  }, [currentUser?.id, currentUser?.role]);

  // Load saved factories when currentUser changes
  useEffect(() => {
    if (!currentUser) {
      setSavedFactoryIds([]);
      return;
    }
    let active = true;
    ApiClient.getSavedFactoryIds(currentUser.id)
      .then((ids) => {
        if (active) setSavedFactoryIds(ids);
      })
      .catch(() => {
        if (active) setSavedFactoryIds(StorageRepository.getSavedFactoryIds(currentUser.id));
      });
    return () => {
      active = false;
    };
  }, [currentUser?.id]);

  // Local cache helpers
  const saveAllFactories = (updated: Factory[]) => {
    setFactories(updated);
    StorageRepository.saveFactories(updated);
  };

  const saveAllSuppliers = (updated: Supplier[]) => {
    setSuppliers(updated);
    StorageRepository.saveSuppliers(updated);
  };

  const saveAllRFQs = (updated: BuyerRequest[]) => {
    setBuyerRequests(updated);
    StorageRepository.saveRFQs(updated);
  };

  const saveAllQuotations = (updated: Quotation[]) => {
    setQuotations(updated);
    StorageRepository.saveQuotations(updated);
  };

  const saveAllInquiries = (updated: Inquiry[]) => {
    setInquiries(updated);
    StorageRepository.saveInquiries(updated);
  };

  const saveAllJobs = (updated: Job[]) => {
    setJobs(updated);
    StorageRepository.saveJobs(updated);
  };

  const saveAllApplications = (updated: JobApplication[]) => {
    setApplications(updated);
    StorageRepository.saveApplications(updated);
  };

  const saveAllNotifications = (updated: NotificationItem[]) => {
    setNotifications(updated);
    StorageRepository.saveNotifications(updated);
  };

  // Factory Handlers
  const addFactory = (data: Omit<Factory, 'id' | 'createdAt' | 'updatedAt'>): Factory => {
    const now = new Date().toISOString();
    const newFactory: Factory = {
      ...data,
      id: `fac-${Date.now()}`,
      createdAt: now,
      updatedAt: now,
    };
    saveAllFactories([newFactory, ...factories]);

    const actor = { id: currentUser?.id || 'unknown', fullName: currentUser?.fullName || 'Anonymous' };
    ApiClient.createFactory(newFactory, actor)
      .then(({ auditLog }) => {
        setAuditLogs((prev) => [auditLog, ...prev]);
      })
      .catch(() => {
        const log = StorageRepository.addAuditLog({
          actorId: actor.id,
          actorName: actor.fullName,
          action: 'Registered New Factory Profile',
          entityType: 'factory',
          entityId: newFactory.id,
          details: `Factory "${newFactory.name}" submitted in ${newFactory.district}.`,
        });
        setAuditLogs((prev) => [log, ...prev]);
      });

    return newFactory;
  };

  const saveFactoryWizard = async (
    factory: Factory,
    isNew: boolean
  ): Promise<{ ok: boolean; factory?: Factory; error?: string }> => {
    const actor = { id: currentUser?.id || factory.ownerId || 'unknown', fullName: currentUser?.fullName || 'Factory Owner' };
    try {
      if (isNew) {
        const res = await ApiClient.createFactory(factory, actor);
        const saved = res.factory;
        saveAllFactories([saved, ...factories.filter((f) => f.id !== saved.id)]);
        if (res.auditLog) {
          setAuditLogs((prev) => [res.auditLog, ...prev]);
        }
        return { ok: true, factory: saved };
      } else {
        const saved = await ApiClient.updateFactory(factory);
        saveAllFactories(factories.map((f) => (f.id === saved.id ? saved : f)));
        return { ok: true, factory: saved };
      }
    } catch (err: any) {
      if (typeof err?.status === 'number') {
        return { ok: false, error: err.message || 'Validation or permission error while saving factory.' };
      }
      // Offline / static Vercel fallback
      const now = new Date().toISOString();
      const fallbackFactory: Factory = {
        ...factory,
        verificationStatus: factory.verificationStatus === 'draft' ? 'draft' : 'submitted',
        updatedAt: now,
      };
      if (isNew) {
        saveAllFactories([fallbackFactory, ...factories.filter((f) => f.id !== fallbackFactory.id)]);
      } else {
        saveAllFactories(factories.map((f) => (f.id === fallbackFactory.id ? fallbackFactory : f)));
      }
      return { ok: true, factory: fallbackFactory };
    }
  };

  const verifyCertification = async (
    factoryId: string,
    certId: string,
    status: VerificationStatus,
    remarks?: string
  ) => {
    const actor = { id: currentUser?.id || '', fullName: currentUser?.fullName || 'Administrator' };
    const updated = factories.map((f) =>
      f.id === factoryId
        ? {
            ...f,
            certifications: f.certifications.map((c) =>
              c.id === certId ? { ...c, verificationStatus: status, adminRemarks: remarks } : c
            ),
          }
        : f
    );
    saveAllFactories(updated);

    try {
      const res = await ApiClient.verifyCertification(factoryId, certId, status, remarks, actor);
      if (res.auditLog) setAuditLogs((prev) => [res.auditLog, ...prev]);
      if (res.notification) saveAllNotifications([res.notification, ...notifications]);
      await refreshData();
    } catch {
      // fallback already applied to local state
    }
  };

  const verifyFactoryDocument = async (
    factoryId: string,
    docId: string,
    status: VerificationStatus,
    remarks?: string
  ) => {
    const actor = { id: currentUser?.id || '', fullName: currentUser?.fullName || 'Administrator' };
    const updated = factories.map((f) =>
      f.id === factoryId
        ? {
            ...f,
            documents: (f.documents || []).map((d) =>
              d.id === docId ? { ...d, verificationStatus: status, adminRemarks: remarks } : d
            ),
          }
        : f
    );
    saveAllFactories(updated);

    try {
      const res = await ApiClient.verifyFactoryDocument(factoryId, docId, status, remarks, actor);
      if (res.auditLog) setAuditLogs((prev) => [res.auditLog, ...prev]);
      if (res.notification) saveAllNotifications([res.notification, ...notifications]);
      await refreshData();
    } catch {
      // fallback already applied to local state
    }
  };

  const updateFactory = (factory: Factory) => {
    const timestamped = { ...factory, updatedAt: new Date().toISOString() };
    const updated = factories.map((f) => (f.id === factory.id ? timestamped : f));
    saveAllFactories(updated);

    const existingTimer = factoryUpdateTimers.current.get(factory.id);
    if (existingTimer) clearTimeout(existingTimer);
    const timer = setTimeout(() => {
      factoryUpdateTimers.current.delete(factory.id);
      ApiClient.updateFactory(timestamped).catch(() => {});
    }, 250);
    factoryUpdateTimers.current.set(factory.id, timer);
  };

  const updateFactoryVerification = (factoryId: string, status: VerificationStatus, auditNote?: string) => {
    const target = factories.find((f) => f.id === factoryId);
    if (!target) return;

    const updated = factories.map((f) =>
      f.id === factoryId ? { ...f, verificationStatus: status, updatedAt: new Date().toISOString() } : f
    );
    saveAllFactories(updated);

    const actor = { id: currentUser?.id || '', fullName: currentUser?.fullName || 'Administrator' };
    ApiClient.updateFactoryVerification(factoryId, status, auditNote, actor)
      .then(({ auditLog, notification }) => {
        setAuditLogs((prev) => [auditLog, ...prev]);
        if (notification) {
          saveAllNotifications([notification, ...notifications]);
        }
      })
      .catch(() => {
        const log = StorageRepository.addAuditLog({
          actorId: actor.id,
          actorName: actor.fullName,
          action: `Factory Verification Status Changed to: ${status.toUpperCase()}`,
          entityType: 'factory',
          entityId: factoryId,
          details: auditNote || `Status updated for ${target.name}.`,
        });
        setAuditLogs((prev) => [log, ...prev]);

        if (target.ownerId) {
          const notif: NotificationItem = {
            id: `notif-${Date.now()}`,
            userId: target.ownerId,
            title: `Factory Verification Update: ${status}`,
            message: `Your factory profile "${target.name}" has been marked as ${status}.${auditNote ? ` Note: ${auditNote}` : ''}`,
            notificationType: 'verification',
            linkUrl: '/dashboard/factory',
            createdAt: new Date().toISOString(),
          };
          saveAllNotifications([notif, ...notifications]);
        }
      });
  };

  // Supplier Handlers
  const addSupplier = (data: Omit<Supplier, 'id' | 'createdAt'>): Supplier => {
    const newSupplier: Supplier = {
      ...data,
      id: `sup-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    saveAllSuppliers([newSupplier, ...suppliers]);
    ApiClient.createSupplier(newSupplier).catch(() => {});
    return newSupplier;
  };

  const addSupplierProduct = (
    supplierId: string,
    productData: Omit<SupplierProduct, 'id' | 'supplierId'>
  ): SupplierProduct => {
    const newProd: SupplierProduct = {
      ...productData,
      id: `sp-${Date.now()}`,
      supplierId,
    };
    const updated = suppliers.map((s) =>
      s.id === supplierId ? { ...s, products: [...s.products, newProd] } : s
    );
    saveAllSuppliers(updated);
    ApiClient.addSupplierProduct(supplierId, newProd).catch(() => {});
    return newProd;
  };

  const updateSupplierVerification = (supplierId: string, status: VerificationStatus, auditNote?: string) => {
    const target = suppliers.find((s) => s.id === supplierId);
    if (!target) return;

    const updated = suppliers.map((s) =>
      s.id === supplierId ? { ...s, verificationStatus: status } : s
    );
    saveAllSuppliers(updated);

    const actor = { id: currentUser?.id || '', fullName: currentUser?.fullName || 'Administrator' };
    ApiClient.updateSupplierVerification(supplierId, status, auditNote, actor)
      .then(({ auditLog, notification }) => {
        setAuditLogs((prev) => [auditLog, ...prev]);
        if (notification) {
          saveAllNotifications([notification, ...notifications]);
        }
      })
      .catch(() => {
        const log = StorageRepository.addAuditLog({
          actorId: actor.id,
          actorName: actor.fullName,
          action: `Supplier Verification Status Changed to: ${status.toUpperCase()}`,
          entityType: 'supplier',
          entityId: supplierId,
          details: auditNote || `Status updated for ${target.companyName}.`,
        });
        setAuditLogs((prev) => [log, ...prev]);

        if (target.ownerId) {
          const notif: NotificationItem = {
            id: `notif-${Date.now()}`,
            userId: target.ownerId,
            title: `Supplier Verification Update: ${status}`,
            message: `Your supplier profile "${target.companyName}" has been marked as ${status}.${auditNote ? ` Note: ${auditNote}` : ''}`,
            notificationType: 'verification',
            linkUrl: '/dashboard/supplier',
            createdAt: new Date().toISOString(),
          };
          saveAllNotifications([notif, ...notifications]);
        }
      });
  };

  // RFQ Handlers
  const updateRfqStatus = (rfqId: string, status: BuyerRequest['status']) => {
    const target = buyerRequests.find((r) => r.id === rfqId);
    if (!target) return;

    const updated = buyerRequests.map((r) => (r.id === rfqId ? { ...r, status } : r));
    saveAllRFQs(updated);

    const actor = { id: currentUser?.id || '', fullName: currentUser?.fullName || 'Administrator' };
    ApiClient.updateRfqStatus(rfqId, status, actor)
      .then(({ auditLog }) => {
        if (auditLog) setAuditLogs((prev) => [auditLog, ...prev]);
      })
      .catch(() => {
        const log = StorageRepository.addAuditLog({
          actorId: actor.id,
          actorName: actor.fullName,
          action: `RFQ Status Changed to: ${status.toUpperCase()}`,
          entityType: 'rfq',
          entityId: rfqId,
          details: `${target.productType} (${target.buyerCompany}) marked as ${status}.`,
        });
        setAuditLogs((prev) => [log, ...prev]);
      });
  };
  const submitRFQ = (rfqData: Omit<BuyerRequest, 'id' | 'createdAt' | 'quotationCount'>): BuyerRequest => {
    const newRfq: BuyerRequest = {
      ...rfqData,
      id: `rfq-${Date.now()}`,
      quotationCount: 0,
      createdAt: new Date().toISOString(),
    };
    saveAllRFQs([newRfq, ...buyerRequests]);

    ApiClient.createRfq(newRfq)
      .then(({ notification }) => {
        if (notification) {
          saveAllNotifications([notification, ...notifications]);
        }
      })
      .catch(() => {
        const notif: NotificationItem = {
          id: `notif-${Date.now()}`,
          userId: 'user-factory-1',
          title: 'New RFQ Submitted in Your Category',
          message: `${newRfq.buyerCompany} submitted an RFQ for ${newRfq.quantity.toLocaleString()} pcs ${newRfq.productType}.`,
          notificationType: 'rfq',
          linkUrl: '/dashboard/factory',
          createdAt: new Date().toISOString(),
        };
        saveAllNotifications([notif, ...notifications]);
      });

    return newRfq;
  };

  const submitQuotation = (quoteData: Omit<Quotation, 'id' | 'createdAt' | 'status'>): Quotation => {
    const newQuote: Quotation = {
      ...quoteData,
      id: `quote-${Date.now()}`,
      status: 'submitted',
      createdAt: new Date().toISOString(),
    };
    saveAllQuotations([newQuote, ...quotations]);

    const updatedRFQs = buyerRequests.map((r) =>
      r.id === quoteData.buyerRequestId ? { ...r, quotationCount: (r.quotationCount || 0) + 1 } : r
    );
    saveAllRFQs(updatedRFQs);

    ApiClient.createQuotation(newQuote)
      .then(({ notification }) => {
        if (notification) {
          saveAllNotifications([notification, ...notifications]);
        }
      })
      .catch(() => {
        const targetRFQ = buyerRequests.find((r) => r.id === quoteData.buyerRequestId);
        if (targetRFQ) {
          const notif: NotificationItem = {
            id: `notif-${Date.now()}`,
            userId: targetRFQ.buyerId,
            title: 'New Quotation Received',
            message: `${newQuote.factoryName} submitted a quote of ${newQuote.quotedPrice} ${newQuote.currency}/pc for your RFQ.`,
            notificationType: 'quotation',
            linkUrl: '/dashboard/buyer',
            createdAt: new Date().toISOString(),
          };
          saveAllNotifications([notif, ...notifications]);
        }
      });

    return newQuote;
  };

  const updateQuotationStatus = (quoteId: string, status: Quotation['status']) => {
    const updated = quotations.map((q) => (q.id === quoteId ? { ...q, status } : q));
    saveAllQuotations(updated);
    ApiClient.updateQuotationStatus(quoteId, status).catch(() => {});
  };

  // Inquiry Handlers
  const sendInquiry = (inqData: Omit<Inquiry, 'id' | 'createdAt' | 'status'>): Inquiry => {
    const newInquiry: Inquiry = {
      ...inqData,
      id: `inq-${Date.now()}`,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    saveAllInquiries([newInquiry, ...inquiries]);

    ApiClient.createInquiry(newInquiry)
      .then(({ notification }) => {
        if (notification) {
          saveAllNotifications([notification, ...notifications]);
        }
      })
      .catch(() => {
        const notif: NotificationItem = {
          id: `notif-${Date.now()}`,
          userId: newInquiry.recipientId,
          title: 'New Business Inquiry Received',
          message: `${newInquiry.senderName} (${newInquiry.senderCompany || 'Buyer'}): "${newInquiry.subject}"`,
          notificationType: 'inquiry',
          linkUrl: newInquiry.recipientId === 'user-factory-1' ? '/dashboard/factory' : '/dashboard/buyer',
          createdAt: new Date().toISOString(),
        };
        saveAllNotifications([notif, ...notifications]);
      });

    return newInquiry;
  };

  const updateInquiryStatus = (inquiryId: string, status: Inquiry['status']) => {
    const updated = inquiries.map((i) => (i.id === inquiryId ? { ...i, status } : i));
    saveAllInquiries(updated);
    ApiClient.updateInquiryStatus(inquiryId, status).catch(() => {});
  };

  // Saved factories
  const toggleSaveFactory = (factoryId: string) => {
    if (!currentUser) return;
    const optimistic = savedFactoryIds.includes(factoryId)
      ? savedFactoryIds.filter((id) => id !== factoryId)
      : [...savedFactoryIds, factoryId];
    setSavedFactoryIds(optimistic);

    ApiClient.toggleSavedFactory(currentUser.id, factoryId)
      .then((res) => setSavedFactoryIds(res.savedFactoryIds))
      .catch(() => {
        const updated = StorageRepository.toggleSavedFactory(currentUser.id, factoryId);
        setSavedFactoryIds(updated);
      });
  };

  // Compare factories
  const toggleCompareFactory = (factoryId: string): boolean => {
    if (compareFactoryIds.includes(factoryId)) {
      setCompareFactoryIds((prev) => prev.filter((id) => id !== factoryId));
      return false;
    } else {
      if (compareFactoryIds.length >= 4) {
        return false;
      }
      setCompareFactoryIds((prev) => [...prev, factoryId]);
      return true;
    }
  };

  const clearComparison = () => {
    setCompareFactoryIds([]);
  };

  // Jobs
  const postJob = (data: Omit<Job, 'id' | 'createdAt' | 'status'>): Job => {
    const newJob: Job = {
      ...data,
      id: `job-${Date.now()}`,
      status: 'active',
      createdAt: new Date().toISOString(),
    };
    saveAllJobs([newJob, ...jobs]);
    ApiClient.createJob(newJob).catch(() => {});
    return newJob;
  };

  const updateJobStatus = (jobId: string, status: Job['status']) => {
    const target = jobs.find((j) => j.id === jobId);
    if (!target) return;

    const updated = jobs.map((j) => (j.id === jobId ? { ...j, status } : j));
    saveAllJobs(updated);

    const actor = { id: currentUser?.id || '', fullName: currentUser?.fullName || 'Administrator' };
    ApiClient.updateJobStatus(jobId, status, actor)
      .then(({ auditLog }) => {
        if (auditLog) setAuditLogs((prev) => [auditLog, ...prev]);
      })
      .catch(() => {
        const log = StorageRepository.addAuditLog({
          actorId: actor.id,
          actorName: actor.fullName,
          action: `Job Listing Status Changed to: ${status.toUpperCase()}`,
          entityType: 'job',
          entityId: jobId,
          details: `${target.title} (${target.companyName}) marked as ${status}.`,
        });
        setAuditLogs((prev) => [log, ...prev]);
      });
  };

  const appendAuditLog = (log: AuditLog) => {
    setAuditLogs((prev) => [log, ...prev]);
  };

  const applyForJob = (data: Omit<JobApplication, 'id' | 'createdAt' | 'status'>): JobApplication => {
    const newApp: JobApplication = {
      ...data,
      id: `app-${Date.now()}`,
      status: 'submitted',
      createdAt: new Date().toISOString(),
    };
    saveAllApplications([newApp, ...applications]);

    ApiClient.createJobApplication(newApp)
      .then(({ notification }) => {
        if (notification) {
          saveAllNotifications([notification, ...notifications]);
        }
      })
      .catch(() => {
        const targetJob = jobs.find((j) => j.id === data.jobId);
        if (targetJob) {
          const notif: NotificationItem = {
            id: `notif-${Date.now()}`,
            userId: targetJob.employerId,
            title: 'New Job Application Submitted',
            message: `${newApp.applicantName} applied for "${targetJob.title}".`,
            notificationType: 'job',
            linkUrl: '/dashboard/factory',
            createdAt: new Date().toISOString(),
          };
          saveAllNotifications([notif, ...notifications]);
        }
      });

    return newApp;
  };

  const markNotificationRead = (notificationId: string) => {
    const now = new Date().toISOString();
    const updated = notifications.map((n) => (n.id === notificationId ? { ...n, readAt: now } : n));
    saveAllNotifications(updated);
    ApiClient.markNotificationRead(notificationId).catch(() => {});
  };

  const resetToInitialData = () => {
    StorageRepository.resetAllData();
    setCompareFactoryIds([]);

    ApiClient.resetDatabase(currentUser?.id)
      .then((data) => {
        setFactories(data.factories);
        setSuppliers(data.suppliers);
        setBuyerRequests(data.buyerRequests);
        setQuotations(data.quotations);
        setInquiries(data.inquiries);
        setJobs(data.jobs);
        setApplications(data.applications);
        setNotifications(data.notifications);
        setAuditLogs(data.auditLogs);
        setInsights(data.insights);
        if (currentUser) setSavedFactoryIds(data.savedFactoryIds);
      })
      .catch(() => {
        setFactories(StorageRepository.getFactories());
        setSuppliers(StorageRepository.getSuppliers());
        setBuyerRequests(StorageRepository.getRFQs());
        setQuotations(StorageRepository.getQuotations());
        setInquiries(StorageRepository.getInquiries());
        setJobs(StorageRepository.getJobs());
        setApplications(StorageRepository.getApplications());
        setNotifications(StorageRepository.getNotifications());
        setAuditLogs(StorageRepository.getAuditLogs());
        setInsights(StorageRepository.getInsights());
      });
  };

  return (
    <DataContext.Provider
      value={{
        factories,
        suppliers,
        buyerRequests,
        quotations,
        inquiries,
        jobs,
        applications,
        notifications,
        savedFactoryIds,
        compareFactoryIds,
        auditLogs,
        insights,
        isDbConnected,
        addFactory,
        saveFactoryWizard,
        updateFactory,
        updateFactoryVerification,
        verifyCertification,
        verifyFactoryDocument,
        refreshData,
        addSupplier,
        addSupplierProduct,
        updateSupplierVerification,
        submitRFQ,
        updateRfqStatus,
        submitQuotation,
        updateQuotationStatus,
        sendInquiry,
        updateInquiryStatus,
        toggleSaveFactory,
        toggleCompareFactory,
        clearComparison,
        postJob,
        updateJobStatus,
        applyForJob,
        markNotificationRead,
        appendAuditLog,
        resetToInitialData,
      }}
    >
      {children}
    </DataContext.Provider>
  );
};

export const useData = () => {
  const context = useContext(DataContext);
  if (!context) {
    throw new Error('useData must be used within a DataProvider');
  }
  return context;
};
