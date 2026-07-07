'use client';

import { useState, useEffect, useRef } from 'react';

interface ScanResult {
  valid: boolean;
  message: string;
  office?: { name: string; code: string };
  visitors?: { visitorName: string; checkInTime: string; checkedOut: boolean }[];
}
import { Html5Qrcode } from 'html5-qrcode';

interface ScanResult {
  valid: boolean;
  message: string;
  office?: { name: string; code: string };
  visitors?: { visitorName: string; checkInTime: string; checkedOut: boolean }[];
}

interface Office {
  id: string;
  name: string;
  code: string;
  visitors: Visitor[];
}

interface Visitor {
  id: string;
  visitorName: string;
  officeId: string;
  checkInTime: string;
  checkedOut: boolean;
}

export default function Home() {
  const [offices, setOffices] = useState<Office[]>([]);
  const [officeName, setOfficeName] = useState('');
  const [selectedOffice, setSelectedOffice] = useState<Office | null>(null);
  const [visitorName, setVisitorName] = useState('');
  const [scanCode, setScanCode] = useState('');
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [showDeleteModal, setShowDeleteModal] = useState<Office | null>(null);
  const [showCheckinModal, setShowCheckinModal] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const html5QrCodeRef = useRef<Html5Qrcode | null>(null);
  const scannerContainerId = 'scanner-container';

  useEffect(() => {
    fetchOffices();
    return () => {
      if (html5QrCodeRef.current) {
        html5QrCodeRef.current.stop().catch(console.error);
        html5QrCodeRef.current.clear();
      }
    };
  }, []);

  const fetchOffices = async () => {
    try {
      const res = await fetch('/api/offices');
      const data = await res.json();
      setOffices(data);
    } catch (error) {
      console.error('Failed to fetch offices:', error);
    }
  };

  const createOffice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!officeName.trim()) return;
    setIsLoading(true);
    try {
      const res = await fetch('/api/offices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: officeName.trim() }),
      });
      const data = await res.json();
      setOffices([...offices, data]);
      setOfficeName('');
    } catch (error) {
      console.error('Failed to create office:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const deleteOffice = async (officeId: string) => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/offices/${officeId}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setOffices(offices.filter(office => office.id !== officeId));
        setShowDeleteModal(null);
      }
    } catch (error) {
      console.error('Failed to delete office:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const downloadBarcode = (code: string) => {
    window.open(`/api/generate-barcode?data=${code}`);
  };

  const checkInVisitor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOffice || !visitorName.trim()) return;
    setIsLoading(true);
    try {
      const res = await fetch('/api/visitors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          visitorName: visitorName.trim(),
          officeId: selectedOffice.id
        }),
      });
      const visitor = await res.json();
      const updatedOffice = offices.find(o => o.id === selectedOffice.id);
      if (updatedOffice) {
        const updatedVisitors = [...updatedOffice.visitors, visitor];
        setSelectedOffice({ ...updatedOffice, visitors: updatedVisitors });
        setOffices(offices.map(o =>
          o.id === selectedOffice.id ? { ...o, visitors: updatedVisitors } : o
        ));
      }
      setVisitorName('');
      setShowCheckinModal(false);
    } catch (error) {
      console.error('Failed to check in visitor:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const checkOutVisitor = async (visitorId: string) => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/visitors', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visitorId }),
      });
      if (res.ok) {
        await fetchOffices();
        if (selectedOffice) {
          const updatedOffice = offices.find(o => o.id === selectedOffice.id);
          if (updatedOffice) setSelectedOffice(updatedOffice);
        }
      }
    } catch (error) {
      console.error('Failed to check out visitor:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const scanCodeHandler = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scanCode.trim()) return;
    await processScannedCode(scanCode.trim().toUpperCase());
    setScanCode('');
  };

  const processScannedCode = async (code: string) => {
    setIsLoading(true);
    setCameraError(null);
    try {
      const res = await fetch(`/api/scan?code=${code}`);
      const data = await res.json();
      setScanResult(data);
      setActiveTab('scanner');
    } catch (error) {
      console.error('Failed to process scan:', error);
      setCameraError('Failed to verify code. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const startCamera = async () => {
    setCameraError(null);
    setIsScanning(true);
    const container = document.getElementById(scannerContainerId);
    if (!container) {
      setCameraError('Scanner container not found');
      setIsScanning(false);
      return;
    }
    if (html5QrCodeRef.current) {
      try {
        await html5QrCodeRef.current.stop();
        html5QrCodeRef.current.clear();
      } catch (_) {}
      html5QrCodeRef.current = null;
    }
    try {
      const scanner = new Html5Qrcode(scannerContainerId);
      html5QrCodeRef.current = scanner;
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 250, height: 250 } },
        (decodedText) => {
          stopCamera();
          processScannedCode(decodedText);
        },
        (errorMessage) => {
          if (!errorMessage?.includes('NoMultiCode')) {
            console.warn('Scan error:', errorMessage);
          }
        }
      );
      setCameraError(null);
    } catch (err: any) {
      console.error('Camera start error:', err);
      setCameraError(err?.message || 'Unable to access camera. Please allow camera permissions or enter code manually.');
      setIsScanning(false);
    }
  };

  const stopCamera = () => {
    setIsScanning(false);
    if (html5QrCodeRef.current) {
      html5QrCodeRef.current.stop()
        .catch(console.error)
        .finally(() => {
          html5QrCodeRef.current?.clear();
        });
      html5QrCodeRef.current = null;
    }
  };

  const totalVisitors = offices.reduce((acc, office) => acc + office.visitors.length, 0);
  const activeVisitors = offices.reduce((acc, office) =>
    acc + office.visitors.filter(v => !v.checkedOut).length, 0
  );

  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getTimeAgo = (timestamp: string) => {
    const diff = Date.now() - new Date(timestamp).getTime();
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-50">
      {isLoading && (
        <div className="fixed inset-0 bg-black bg-opacity-30 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-4 flex items-center space-x-3">
            <div className="w-6 h-6 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
            <span className="text-gray-700">Processing...</span>
          </div>
        </div>
      )}

      <header className="bg-white shadow-md border-b border-gray-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 sm:py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2 sm:space-x-3">
              <div className="w-8 h-8 sm:w-10 sm:h-10 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-lg flex items-center justify-center flex-shrink-0">
                <svg className="w-5 h-5 sm:w-6 sm:h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                </svg>
              </div>
              <h1 className="text-lg sm:text-2xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
                Visitor Management
              </h1>
            </div>
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="sm:hidden p-2 rounded-lg hover:bg-gray-100"
            >
              <svg className="w-6 h-6 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <div className="hidden sm:flex items-center space-x-4">
              <div className="text-sm text-gray-600">
                <span className="font-semibold">{offices.length}</span> Offices
              </div>
              <div className="text-sm text-gray-600">
                <span className="font-semibold">{activeVisitors}</span> Active
              </div>
            </div>
          </div>
          {mobileMenuOpen && (
            <div className="sm:hidden mt-3 pt-3 border-t border-gray-100">
              <div className="flex justify-around text-sm">
                <div className="text-gray-600">
                  <span className="font-semibold text-gray-900">{offices.length}</span> Offices
                </div>
                <div className="text-gray-600">
                  <span className="font-semibold text-gray-900">{totalVisitors}</span> Total
                </div>
                <div className="text-gray-600">
                  <span className="font-semibold text-green-600">{activeVisitors}</span> Active
                </div>
              </div>
            </div>
          )}
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-4 sm:mt-6">
        <div className="border-b border-gray-200 overflow-x-auto">
          <nav className="-mb-px flex space-x-4 sm:space-x-8 min-w-max">
            {['dashboard', 'offices', 'visitors', 'scanner', 'workflow'].map((tab) => (
              <button
                key={tab}
                onClick={() => { setActiveTab(tab); setMobileMenuOpen(false); }}
                className={`py-2 px-1 border-b-2 font-medium text-xs sm:text-sm whitespace-nowrap flex items-center space-x-1 sm:space-x-2 capitalize ${
                  activeTab === tab
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <span>{tab}</span>
              </button>
            ))}
          </nav>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6">
        {activeTab === 'dashboard' && (
          <div className="space-y-4 sm:space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="bg-white rounded-xl shadow-sm p-4 sm:p-6 border border-gray-100 hover:shadow-md transition-shadow">
                <div className="flex items-center justify-between">
                  <div><p className="text-xs sm:text-sm text-gray-500">Total Offices</p><p className="text-2xl sm:text-3xl font-bold text-gray-900">{offices.length}</p></div>
                  <div className="w-10 h-10 sm:w-12 sm:h-12 bg-blue-100 rounded-lg flex items-center justify-center">
                    <svg className="w-5 h-5 sm:w-6 sm:h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                    </svg>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-xl shadow-sm p-4 sm:p-6 border border-gray-100 hover:shadow-md transition-shadow">
                <div className="flex items-center justify-between">
                  <div><p className="text-xs sm:text-sm text-gray-500">Total Visitors</p><p className="text-2xl sm:text-3xl font-bold text-gray-900">{totalVisitors}</p></div>
                  <div className="w-10 h-10 sm:w-12 sm:h-12 bg-green-100 rounded-lg flex items-center justify-center">
                    <svg className="w-5 h-5 sm:w-6 sm:h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                    </svg>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-xl shadow-sm p-4 sm:p-6 border border-gray-100 hover:shadow-md transition-shadow">
                <div className="flex items-center justify-between">
                  <div><p className="text-xs sm:text-sm text-gray-500">Active Visitors</p><p className="text-2xl sm:text-3xl font-bold text-green-600">{activeVisitors}</p></div>
                  <div className="w-10 h-10 sm:w-12 sm:h-12 bg-purple-100 rounded-lg flex items-center justify-center">
                    <svg className="w-5 h-5 sm:w-6 sm:h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-xl shadow-sm p-4 sm:p-6 border border-gray-100 hover:shadow-md transition-shadow">
                <div className="flex items-center justify-between">
                  <div><p className="text-xs sm:text-sm text-gray-500">Checked Out</p><p className="text-2xl sm:text-3xl font-bold text-gray-400">{totalVisitors - activeVisitors}</p></div>
                  <div className="w-10 h-10 sm:w-12 sm:h-12 bg-gray-100 rounded-lg flex items-center justify-center">
                    <svg className="w-5 h-5 sm:w-6 sm:h-6 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                </div>
              </div>
            </div>
            <div className="bg-white rounded-xl shadow-sm p-4 sm:p-6 border border-gray-100">
              <h3 className="text-base sm:text-lg font-semibold text-gray-900 mb-3 sm:mb-4">Recent Activity</h3>
              <div className="space-y-2 sm:space-y-3">
                {offices.slice(0, 5).map((office) => (
                  <div key={office.id} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
                    <div className="flex items-center space-x-2 sm:space-x-3">
                      <div className="w-7 h-7 sm:w-8 sm:h-8 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0">
                        <span className="text-blue-600 font-semibold text-xs sm:text-sm">{office.name[0]}</span>
                      </div>
                      <div>
                        <p className="font-medium text-gray-900 text-sm sm:text-base">{office.name}</p>
                        <p className="text-xs sm:text-sm text-gray-500 font-mono">Code: {office.code}</p>
                      </div>
                    </div>
                    <div className="text-xs sm:text-sm text-gray-500">
                      {office.visitors.filter(v => !v.checkedOut).length} active
                    </div>
                  </div>
                ))}
                {offices.length === 0 && (
                  <p className="text-gray-500 text-center py-8 text-sm sm:text-base">No offices created yet. Create your first office!</p>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'offices' && (
          <div className="space-y-4 sm:space-y-6">
            <div className="bg-white rounded-xl shadow-sm p-4 sm:p-6 border border-gray-100">
              <h3 className="text-base sm:text-lg font-semibold text-gray-900 mb-3 sm:mb-4">Create New Office</h3>
              <form onSubmit={createOffice} className="flex flex-col sm:flex-row gap-3 sm:gap-4">
                <input
                  type="text"
                  value={officeName}
                  onChange={(e) => setOfficeName(e.target.value)}
                  placeholder="Enter office name..."
                  className="flex-1 px-3 sm:px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-gray-900 placeholder-gray-400 text-sm sm:text-base"
                  required
                />
                <button
                  type="submit"
                  disabled={isLoading}
                  className="px-4 sm:px-6 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-lg hover:from-blue-700 hover:to-indigo-700 transition-all duration-200 font-medium text-sm sm:text-base whitespace-nowrap flex items-center justify-center space-x-2 disabled:opacity-50"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  <span>Create Office</span>
                </button>
              </form>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              {offices.map((office) => (
                <div key={office.id} className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden hover:shadow-md transition-shadow duration-200">
                  <div className="p-4 sm:p-6">
                    <div className="flex items-start justify-between mb-3 sm:mb-4">
                      <div className="flex-1 min-w-0">
                        <h3 className="text-base sm:text-lg font-semibold text-gray-900 truncate">{office.name}</h3>
                        <p className="text-xs sm:text-sm text-gray-500 font-mono mt-1">Code: {office.code}</p>
                      </div>
                      <span className={`px-2 py-1 text-xs font-medium rounded-full whitespace-nowrap ml-2 ${
                        office.visitors.filter(v => !v.checkedOut).length > 0
                          ? 'bg-green-100 text-green-700'
                          : 'bg-gray-100 text-gray-600'
                      }`}>
                        {office.visitors.filter(v => !v.checkedOut).length} active
                      </span>
                    </div>
                    <div className="space-y-2">
                      <button onClick={() => downloadBarcode(office.code)} className="w-full px-3 sm:px-4 py-2 bg-green-50 text-green-700 rounded-lg hover:bg-green-100 transition-all duration-200 flex items-center justify-center space-x-2 text-sm sm:text-base">
                        <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                        </svg>
                        <span>Download Barcode</span>
                      </button>
                      <button onClick={() => { setSelectedOffice(office); setShowCheckinModal(true); }} className="w-full px-3 sm:px-4 py-2 bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 transition-all duration-200 flex items-center justify-center space-x-2 text-sm sm:text-base">
                        <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                        </svg>
                        <span>Check-in Visitor</span>
                      </button>
                      <button onClick={() => { setSelectedOffice(office); setActiveTab('visitors'); }} className="w-full px-3 sm:px-4 py-2 bg-purple-50 text-purple-700 rounded-lg hover:bg-purple-100 transition-all duration-200 flex items-center justify-center space-x-2 text-sm sm:text-base">
                        <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        <span>View All Visitors</span>
                      </button>
                      <button onClick={() => setShowDeleteModal(office)} className="w-full px-3 sm:px-4 py-2 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-all duration-200 flex items-center justify-center space-x-2 text-sm sm:text-base">
                        <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                        <span>Delete Office</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
              {offices.length === 0 && (
                <div className="col-span-full text-center py-8 sm:py-12 text-gray-500">
                  <svg className="w-12 h-12 sm:w-16 sm:h-16 mx-auto mb-3 sm:mb-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                  </svg>
                  <p className="text-base sm:text-lg font-medium">No offices created</p>
                  <p className="text-xs sm:text-sm">Create your first office above</p>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'visitors' && (
          <div className="space-y-4 sm:space-y-6">
            <div className="bg-white rounded-xl shadow-sm p-4 sm:p-6 border border-gray-100">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-base sm:text-lg font-semibold text-gray-900">
                    {selectedOffice ? `${selectedOffice.name} - Visitors` : 'All Visitors'}
                  </h3>
                  <p className="text-xs sm:text-sm text-gray-500 mt-1">{activeVisitors} active • {totalVisitors} total</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {selectedOffice && (
                    <button onClick={() => setShowCheckinModal(true)} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center space-x-2 text-sm">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                      </svg>
                      <span>Check-in</span>
                    </button>
                  )}
                  {selectedOffice && (
                    <button onClick={() => setSelectedOffice(null)} className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors text-sm">
                      Clear Filter
                    </button>
                  )}
                </div>
              </div>
            </div>
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200">
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Visitor</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden sm:table-cell">Office</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden md:table-cell">Check-in Time</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {(() => {
                      const allVisitors = selectedOffice
                        ? selectedOffice.visitors
                        : offices.flatMap(o => o.visitors.map(v => ({ ...v, officeName: o.name })));
                      if (allVisitors.length === 0) {
                        return (
                          <tr>
                            <td colSpan={5} className="px-4 py-8 text-center text-gray-500">
                              <svg className="w-12 h-12 mx-auto mb-3 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                              </svg>
                              <p className="text-sm font-medium">No visitors found</p>
                              <p className="text-xs">Check-in a visitor to get started</p>
                            </td>
                          </tr>
                        );
                      }
                      const sortedVisitors = [...allVisitors].sort((a, b) => {
                        if (a.checkedOut !== b.checkedOut) return a.checkedOut ? 1 : -1;
                        return new Date(b.checkInTime).getTime() - new Date(a.checkInTime).getTime();
                      });
                      return sortedVisitors.map((visitor) => {
                        const officeName = 'officeName' in visitor ? visitor.officeName : offices.find(o => o.id === visitor.officeId)?.name || 'Unknown';
                        const isActive = !visitor.checkedOut;
                        return (
                          <tr key={visitor.id} className="hover:bg-gray-50 transition-colors">
                            <td className="px-4 py-3">
                              <div>
                                <p className="font-medium text-gray-900 text-sm">{visitor.visitorName}</p>
                                <p className="text-xs text-gray-500 hidden sm:block">{isActive ? 'Currently in office' : 'Checked out'}</p>
                              </div>
                            </td>
                            <td className="px-4 py-3 hidden sm:table-cell"><span className="text-sm text-gray-700">{officeName}</span></td>
                            <td className="px-4 py-3 hidden md:table-cell">
                              <div>
                                <p className="text-sm text-gray-700">{formatTime(visitor.checkInTime)}</p>
                                <p className="text-xs text-gray-500">{getTimeAgo(visitor.checkInTime)}</p>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                isActive ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                              }`}>
                                <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${isActive ? 'bg-green-500' : 'bg-gray-400'}`}></span>
                                {isActive ? 'Active' : 'Checked Out'}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              {isActive ? (
                                <button onClick={() => checkOutVisitor(visitor.id)} disabled={isLoading} className="text-xs text-red-600 hover:text-red-800 font-medium disabled:opacity-50 flex items-center space-x-1">
                                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                                  </svg>
                                  <span>Check Out</span>
                                </button>
                              ) : (
                                <span className="text-xs text-gray-400">Completed</span>
                              )}
                            </td>
                          </tr>
                        );
                      });
                    })()}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'scanner' && (
          <div className="space-y-4 sm:space-y-6">
            <div className="bg-white rounded-xl shadow-sm p-4 sm:p-8 border border-gray-100 max-w-2xl mx-auto">
              <div className="text-center mb-4 sm:mb-6">
                <div className="w-16 h-16 sm:w-20 sm:h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-3 sm:mb-4">
                  <svg className="w-8 h-8 sm:w-10 sm:h-10 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-gray-900">Security Scanner</h3>
                <p className="text-sm text-gray-500 mt-1">Scan barcode with camera or enter manually</p>
              </div>
              <div className="mb-4">
                {!isScanning ? (
                  <button onClick={startCamera} className="w-full py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-lg hover:from-blue-700 hover:to-indigo-700 transition-all duration-200 font-medium flex items-center justify-center space-x-2">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    <span>Scan with Camera</span>
                  </button>
                ) : (
                  <div className="relative">
                    <div id={scannerContainerId} className="w-full rounded-lg border-2 border-blue-500 bg-black" style={{ height: '250px' }} />
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <div className="w-64 h-32 border-2 border-green-500 rounded-lg opacity-70">
                        <div className="w-full h-full flex items-center justify-center">
                          <div className="w-8 h-8 border-4 border-green-500 border-t-transparent rounded-full animate-spin"></div>
                        </div>
                      </div>
                    </div>
                    <button onClick={stopCamera} className="absolute top-2 right-2 p-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                    <p className="text-center text-sm text-gray-600 mt-2">Scanning... Position barcode in the box</p>
                  </div>
                )}
                {cameraError && (
                  <div className="mt-2 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">{cameraError}</div>
                )}
              </div>
              <div className="relative mb-4">
                <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-gray-300"></div></div>
                <div className="relative flex justify-center text-sm"><span className="px-2 bg-white text-gray-500">Or enter manually</span></div>
              </div>
              <form onSubmit={scanCodeHandler} className="space-y-3 sm:space-y-4">
                <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
                  <input
                    type="text"
                    value={scanCode}
                    onChange={(e) => setScanCode(e.target.value.toUpperCase())}
                    placeholder="Enter barcode code..."
                    className="flex-1 px-3 sm:px-4 py-2 sm:py-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent font-mono text-base sm:text-lg text-gray-900 placeholder-gray-400 uppercase"
                    required
                  />
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="px-6 sm:px-8 py-2 sm:py-3 bg-gradient-to-r from-red-600 to-red-700 text-white rounded-lg hover:from-red-700 hover:to-red-800 transition-all duration-200 font-medium text-sm sm:text-base whitespace-nowrap flex items-center justify-center space-x-2 disabled:opacity-50"
                  >
                    <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                    <span>Verify</span>
                  </button>
                </div>
              </form>
           {scanResult && (
  <div className={`mt-4 sm:mt-6 p-4 sm:p-6 rounded-lg ${scanResult.valid ? 'bg-green-50 border-2 border-green-200' : 'bg-red-50 border-2 border-red-200'}`}>
    <div className="flex items-start sm:items-center space-x-3">
      <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center flex-shrink-0 ${scanResult.valid ? 'bg-green-500' : 'bg-red-500'}`}>
        {scanResult.valid ? (
          <svg className="w-5 h-5 sm:w-6 sm:h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
          </svg>
        ) : (
          <svg className="w-5 h-5 sm:w-6 sm:h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" />
          </svg>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <h4 className={`text-base sm:text-lg font-bold ${scanResult.valid ? 'text-green-700' : 'text-red-700'}`}>
          {scanResult.valid ? 'ACCESS GRANTED' : 'ACCESS DENIED'}
        </h4>
        <p className="text-xs sm:text-sm text-gray-600 break-words">{scanResult.message}</p>
      </div>
    </div>

    {scanResult.valid && scanResult.visitors && scanResult.visitors.length > 0 && (
      <div className="mt-3 sm:mt-4 pt-3 sm:pt-4 border-t border-green-200">
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Active Visitors</p>
        <div className="space-y-2">
          {scanResult.visitors.map((visitor: any, index: number) => (
            <div key={index} className="flex items-center justify-between text-sm">
              <span className="font-medium text-gray-900">{visitor.visitorName}</span>
              <span className="text-xs text-gray-500">{new Date(visitor.checkInTime).toLocaleTimeString()}</span>
            </div>
          ))}
        </div>
      </div>
    )}
  </div>
)}
              <div className="mt-4 sm:mt-6 p-3 sm:p-4 bg-gray-50 rounded-lg">
                <h5 className="text-xs sm:text-sm font-semibold text-gray-700 mb-2">Quick Tips:</h5>
                <ul className="text-xs text-gray-600 space-y-1">
                  <li>Click "Scan with Camera" to use your phone camera</li>
                  <li>Or enter the office code manually</li>
                  <li>Codes are case-sensitive (use uppercase)</li>
                  <li>Each office has a unique 7-character code</li>
                </ul>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'workflow' && (
          <div className="bg-white rounded-xl shadow-sm p-4 sm:p-8 border border-gray-100 max-w-4xl mx-auto">
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-6 sm:mb-8 text-center">Complete Workflow Guide</h2>
            <div className="space-y-6 sm:space-y-8">
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4 p-4 bg-blue-50 rounded-xl border border-blue-200">
                <div className="w-10 h-10 sm:w-12 sm:h-12 bg-blue-600 rounded-full flex items-center justify-center flex-shrink-0">
                  <span className="text-white font-bold text-base sm:text-lg">1</span>
                </div>
                <div className="flex-1">
                  <h4 className="font-semibold text-gray-900 text-sm sm:text-base">Create Office</h4>
                  <p className="text-xs sm:text-sm text-gray-600">Go to Offices tab → Enter office name → Click "Create Office"</p>
                  <p className="text-xs text-gray-500 mt-1">Each office gets a unique 7-character code (e.g., SAL1234)</p>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4 p-4 bg-green-50 rounded-xl border border-green-200">
                <div className="w-10 h-10 sm:w-12 sm:h-12 bg-green-600 rounded-full flex items-center justify-center flex-shrink-0">
                  <span className="text-white font-bold text-base sm:text-lg">2</span>
                </div>
                <div className="flex-1">
                  <h4 className="font-semibold text-gray-900 text-sm sm:text-base">Download Barcode</h4>
                  <p className="text-xs sm:text-sm text-gray-600">Click "Download Barcode" on any office card</p>
                  <p className="text-xs text-gray-500 mt-1">PNG file downloads - Print and attach to ID cards</p>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4 p-4 bg-purple-50 rounded-xl border border-purple-200">
                <div className="w-10 h-10 sm:w-12 sm:h-12 bg-purple-600 rounded-full flex items-center justify-center flex-shrink-0">
                  <span className="text-white font-bold text-base sm:text-lg">3</span>
                </div>
                <div className="flex-1">
                  <h4 className="font-semibold text-gray-900 text-sm sm:text-base">Check-in Visitor</h4>
                  <p className="text-xs sm:text-sm text-gray-600">Click "Check-in Visitor" → Enter visitor name → Check-in</p>
                  <p className="text-xs text-gray-500 mt-1">Visitor appears in the Visitors table with active status</p>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4 p-4 bg-red-50 rounded-xl border border-red-200">
                <div className="w-10 h-10 sm:w-12 sm:h-12 bg-red-600 rounded-full flex items-center justify-center flex-shrink-0">
                  <span className="text-white font-bold text-base sm:text-lg">4</span>
                </div>
                <div className="flex-1">
                  <h4 className="font-semibold text-gray-900 text-sm sm:text-base">Security Scan</h4>
                  <p className="text-xs sm:text-sm text-gray-600">Go to Scanner → Scan barcode with camera or enter code manually</p>
                  <p className="text-xs text-gray-500 mt-1">Shows visitor name, office, and status instantly</p>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4 p-4 bg-yellow-50 rounded-xl border border-yellow-200">
                <div className="w-10 h-10 sm:w-12 sm:h-12 bg-yellow-600 rounded-full flex items-center justify-center flex-shrink-0">
                  <span className="text-white font-bold text-base sm:text-lg">5</span>
                </div>
                <div className="flex-1">
                  <h4 className="font-semibold text-gray-900 text-sm sm:text-base">Check-out Visitor</h4>
                  <p className="text-xs sm:text-sm text-gray-600">Visitors tab → Click "Check Out" next to visitor</p>
                  <p className="text-xs text-gray-500 mt-1">Visitor is marked as checked out in the system</p>
                </div>
              </div>
              <div className="mt-6 p-4 sm:p-6 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl border border-blue-200">
                <h4 className="font-semibold text-gray-900 text-sm sm:text-base mb-2">Complete Flow</h4>
                <div className="text-xs sm:text-sm text-gray-700 space-y-1">
                  <p>1. Security gives visitor the ID card with barcode</p>
                  <p>2. Security scans barcode using phone camera</p>
                  <p>3. System instantly verifies office and visitor</p>
                  <p>4. Security sees "Welcome [Visitor] to [Office]"</p>
                  <p className="font-medium text-green-600 mt-2">Fake IDs are rejected instantly!</p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {showCheckinModal && selectedOffice && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-3 sm:p-4 z-50">
          <div className="bg-white rounded-xl max-w-md w-full p-4 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg sm:text-xl font-semibold text-gray-900">Check-in Visitor</h3>
              <button onClick={() => { setShowCheckinModal(false); setVisitorName(''); }} className="p-1 sm:p-2 hover:bg-gray-100 rounded-lg transition-colors">
                <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="mb-4 p-3 bg-blue-50 rounded-lg border border-blue-100">
              <p className="text-sm text-gray-600">Checking in visitor for: <span className="font-semibold text-gray-900">{selectedOffice.name}</span></p>
              <p className="text-xs text-gray-500 mt-1">Code: {selectedOffice.code}</p>
            </div>
            <form onSubmit={checkInVisitor} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Visitor Name *</label>
                <input
                  type="text"
                  value={visitorName}
                  onChange={(e) => setVisitorName(e.target.value)}
                  placeholder="Enter visitor name..."
                  className="w-full px-3 sm:px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-gray-900 placeholder-gray-400 text-sm sm:text-base"
                  required
                  autoFocus
                />
              </div>
              <div className="flex flex-col sm:flex-row space-y-2 sm:space-y-0 sm:space-x-3 pt-2">
                <button type="submit" disabled={isLoading} className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium text-sm sm:text-base disabled:opacity-50">Check-in</button>
                <button type="button" onClick={() => { setShowCheckinModal(false); setVisitorName(''); }} className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors text-sm sm:text-base">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showDeleteModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-3 sm:p-4 z-50">
          <div className="bg-white rounded-xl max-w-md w-full p-4 sm:p-6 shadow-2xl">
            <div className="text-center">
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Delete Office</h3>
              <p className="text-sm text-gray-600 mb-6">Are you sure you want to delete <span className="font-semibold">{showDeleteModal.name}</span>? This will also remove all visitor records for this office.</p>
              <div className="flex flex-col sm:flex-row space-y-2 sm:space-y-0 sm:space-x-3">
                <button onClick={() => deleteOffice(showDeleteModal.id)} disabled={isLoading} className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-medium disabled:opacity-50">Yes, Delete</button>
                <button onClick={() => setShowDeleteModal(null)} className="flex-1 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors">Cancel</button>
              </div>
            </div>
          </div>
        </div>
      )}

      <footer className="bg-white border-t border-gray-200 mt-6 sm:mt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 sm:py-4">
          <p className="text-center text-xs sm:text-sm text-gray-500">© 2024 Visitor Management System • Secure • Professional</p>
        </div>
      </footer>
    </div>
  );
}
