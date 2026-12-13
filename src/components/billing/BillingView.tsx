import React, { useState } from 'react';
import { useLab } from '../../context/LabContext';
import { 
  CreditCard, 
  Search, 
  IndianRupee, 
  Printer, 
  TrendingUp, 
  AlertCircle, 
  CheckCircle2, 
  Clock, 
  Receipt,
  X
} from 'lucide-react';
import { PathologyReport, PaymentMode } from '../../types';

export const BillingView: React.FC = () => {
  const { reports, settings, saveReport, t } = useLab();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPaymentMode, setSelectedPaymentMode] = useState<string>('All');
  const [activeReceiptReport, setActiveReceiptReport] = useState<PathologyReport | null>(null);

  const activeReports = reports.filter((r) => r.active);

  // Stats calculations
  const totalBilled = activeReports.reduce((sum, r) => sum + r.totalAmount, 0);
  const totalPaid = activeReports.reduce((sum, r) => sum + (r.paidAmount || 0), 0);
  const totalDue = activeReports.reduce((sum, r) => sum + (r.dueAmount || 0), 0);
  const totalDiscounts = activeReports.reduce((sum, r) => sum + (r.discount || 0), 0);

  const filteredBills = activeReports.filter((rep) => {
    const matchesMode = selectedPaymentMode === 'All' || rep.paymentMode === selectedPaymentMode;
    const q = searchQuery.toLowerCase().trim();
    if (!q) return matchesMode;

    return (
      matchesMode &&
      (rep.patientName.toLowerCase().includes(q) ||
        rep.billNo.toLowerCase().includes(q) ||
        rep.patientRegNo.toLowerCase().includes(q) ||
        (rep.patientMobile || '').includes(q))
    );
  });

  const handleUpdatePayment = (rep: PathologyReport, newPaid: number) => {
    const due = Math.max(0, rep.totalAmount - rep.discount - newPaid);
    const updated: PathologyReport = {
      ...rep,
      paidAmount: newPaid,
      dueAmount: due,
    };
    saveReport(updated);
  };

  const handlePrintReceipt = () => {
    window.print();
  };

  return (
    <div className="space-y-4 pb-20 md:pb-8">
      {/* Top Header */}
      <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-teal-700" />
            <span>Pathology Billing & Collection Ledger</span>
            <span className="text-xs font-mono font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-600">
              {filteredBills.length} invoices
            </span>
          </h2>
          <p className="text-xs text-slate-500">
            Track daily receipts, patient dues, payment modes, and instant thermal receipts
          </p>
        </div>
      </div>

      {/* 4 Financial Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Total Billed</p>
          <p className="text-2xl font-bold text-slate-900 mt-1 font-mono tabular-nums">
            {settings.currencySymbol}{totalBilled.toLocaleString('en-IN')}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">{activeReports.length} total orders</p>
        </div>

        <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Total Collected</p>
          <p className="text-2xl font-bold text-emerald-600 mt-1 font-mono tabular-nums">
            {settings.currencySymbol}{totalPaid.toLocaleString('en-IN')}
          </p>
          <p className="text-[11px] text-emerald-600 flex items-center gap-0.5 mt-0.5 font-medium">
            <TrendingUp className="w-3 h-3" />
            <span>Settled Payments</span>
          </p>
        </div>

        <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Outstanding Dues</p>
          <p className="text-2xl font-bold text-rose-600 mt-1 font-mono tabular-nums">
            {settings.currencySymbol}{totalDue.toLocaleString('en-IN')}
          </p>
          <p className="text-[11px] text-rose-600 mt-0.5">Pending Patient Balance</p>
        </div>

        <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Total Discounts</p>
          <p className="text-2xl font-bold text-slate-700 mt-1 font-mono tabular-nums">
            {settings.currencySymbol}{totalDiscounts.toLocaleString('en-IN')}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">Concessions & waivers</p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search invoice by patient, bill no, reg no, or phone..."
            value={searchQuery || ''}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-600"
          />
        </div>

        {/* Payment mode filter */}
        <div className="flex items-center gap-1.5 shrink-0 w-full sm:w-auto">
          {['All', 'Cash', 'UPI', 'Card'].map((mode) => (
            <button
              key={mode}
              onClick={() => setSelectedPaymentMode(mode)}
              className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                selectedPaymentMode === mode
                  ? 'bg-teal-700 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      {/* Billing Invoices Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          {filteredBills.length === 0 ? (
            <div className="text-center py-12 px-4 text-slate-500 text-xs">
              <AlertCircle className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p>No billing invoices found matching your search.</p>
            </div>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-semibold">
                  <th className="py-2.5 px-3">Bill No / Date</th>
                  <th className="py-2.5 px-3">Patient</th>
                  <th className="py-2.5 px-3">Tests Ordered</th>
                  <th className="py-2.5 px-3">Mode</th>
                  <th className="py-2.5 px-3 font-mono">Net Billed</th>
                  <th className="py-2.5 px-3 font-mono">Paid</th>
                  <th className="py-2.5 px-3 font-mono">Due</th>
                  <th className="py-2.5 px-3 text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredBills.map((report) => (
                  <tr key={report.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div className="font-mono font-bold text-slate-900">{report.billNo}</div>
                      <div className="text-[10px] text-slate-400 font-mono">{report.sampleDate.split(',')[0]}</div>
                    </td>

                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-900">
                        {report.patientTitle} {report.patientName}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono">
                        {report.patientRegNo}
                      </div>
                    </td>

                    <td className="py-2.5 px-3">
                      <div className="text-slate-800 max-w-[200px] truncate">
                        {report.tests.map((t) => t.testName).join(', ')}
                      </div>
                    </td>

                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">
                        {report.paymentMode || 'Cash'}
                      </span>
                    </td>

                    <td className="py-2.5 px-3 font-mono font-bold text-slate-900 whitespace-nowrap">
                      {settings.currencySymbol}{report.totalAmount}
                    </td>

                    <td className="py-2.5 px-3 font-mono font-semibold text-emerald-700 whitespace-nowrap">
                      {settings.currencySymbol}{report.paidAmount}
                    </td>

                    <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                      {report.dueAmount > 0 ? (
                        <span className="text-rose-600 font-bold bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200">
                          {settings.currencySymbol}{report.dueAmount}
                        </span>
                      ) : (
                        <span className="text-slate-400 font-normal">₹0</span>
                      )}
                    </td>

                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <button
                        onClick={() => setActiveReceiptReport(report)}
                        className="flex items-center gap-1 px-2.5 py-1 rounded bg-teal-50 hover:bg-teal-100 text-teal-800 font-semibold border border-teal-200 transition-colors ml-auto"
                        title="Print Payment Slip"
                      >
                        <Receipt className="w-3.5 h-3.5" />
                        <span>Slip</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Payment Receipt Slip Modal */}
      {activeReceiptReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl border border-slate-200 overflow-hidden animate-in zoom-in-95 duration-150">
            <div className="no-print bg-teal-50/80 border-b border-teal-200 text-slate-900 px-4 py-3 flex items-center justify-between">
              <span className="text-xs font-bold">Billing Receipt</span>
              <button
                onClick={() => setActiveReceiptReport(null)}
                className="text-slate-500 hover:text-slate-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div id="receipt-print-area" className="p-6 text-xs text-slate-900 font-mono space-y-3">
              <div className="text-center border-b border-dashed border-slate-300 pb-3">
                <div className="font-bold text-sm text-slate-950 font-sans uppercase">{settings.labName}</div>
                <div className="text-[10px] text-slate-500 font-sans mt-0.5">{settings.address}</div>
                <div className="text-[10px] text-slate-500 font-sans">Ph: {settings.phone}</div>
                <div className="mt-2 font-bold text-xs uppercase tracking-wider text-teal-900">
                  *** PAYMENT RECEIPT ***
                </div>
              </div>

              <div className="space-y-1 text-[11px] border-b border-dashed border-slate-300 pb-3">
                <div className="flex justify-between">
                  <span className="text-slate-500">Bill No:</span>
                  <span className="font-bold">{activeReceiptReport.billNo}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Date:</span>
                  <span>{activeReceiptReport.sampleDate}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Patient:</span>
                  <span className="font-bold">{activeReceiptReport.patientTitle} {activeReceiptReport.patientName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Reg No:</span>
                  <span>{activeReceiptReport.patientRegNo}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Ref By:</span>
                  <span>{activeReceiptReport.refDoctorName}</span>
                </div>
              </div>

              {/* Items */}
              <div className="border-b border-dashed border-slate-300 pb-3 space-y-1.5">
                <div className="font-bold text-[10px] text-slate-500 uppercase flex justify-between">
                  <span>Particulars</span>
                  <span>Amount</span>
                </div>
                {activeReceiptReport.tests.map((t) => (
                  <div key={t.testId} className="flex justify-between text-[11px]">
                    <span className="truncate max-w-[180px]">{t.testName}</span>
                    <span>{settings.currencySymbol}{t.price}</span>
                  </div>
                ))}
              </div>

              {/* Total calculations */}
              <div className="space-y-1 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-500">Subtotal:</span>
                  <span>{settings.currencySymbol}{activeReceiptReport.totalAmount}</span>
                </div>
                {activeReceiptReport.discount > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>Discount:</span>
                    <span>-{settings.currencySymbol}{activeReceiptReport.discount}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-xs pt-1 border-t border-slate-300">
                  <span>Net Paid:</span>
                  <span className="text-emerald-700">{settings.currencySymbol}{activeReceiptReport.paidAmount}</span>
                </div>
                {activeReceiptReport.dueAmount > 0 && (
                  <div className="flex justify-between font-bold text-xs text-rose-600">
                    <span>Balance Due:</span>
                    <span>{settings.currencySymbol}{activeReceiptReport.dueAmount}</span>
                  </div>
                )}
                <div className="flex justify-between text-[10px] text-slate-500 pt-1">
                  <span>Mode:</span>
                  <span>{activeReceiptReport.paymentMode}</span>
                </div>
              </div>

              <div className="text-center border-t border-dashed border-slate-300 pt-3 text-[10px] text-slate-500">
                Thank you for your visit. Get well soon!
              </div>
            </div>

            <div className="no-print p-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                onClick={() => setActiveReceiptReport(null)}
                className="px-3 py-1.5 border border-slate-300 rounded text-xs text-slate-700 font-semibold"
              >
                Close
              </button>
              <button
                onClick={handlePrintReceipt}
                className="px-4 py-1.5 bg-[#00695C] hover:bg-[#004D40] text-white rounded text-xs font-semibold inline-flex items-center gap-1.5 shadow-2xs"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Receipt</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
