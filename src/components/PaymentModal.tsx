import { useState } from 'react';
import { CheckCircle2, CreditCard, Download, Landmark, Smartphone, X } from 'lucide-react';
import type { FeeRecordItem, SiteSettings } from '../types';
import { apiFetch, formatCurrency } from '../lib/api';
import { downloadFeeReceiptPdf } from '../lib/pdf';

interface PaymentModalProps {
  fee: FeeRecordItem;
  settings: SiteSettings;
  onClose: () => void;
  onSuccess: (updatedFee: FeeRecordItem) => void;
}

export function PaymentModal({ fee, settings, onClose, onSuccess }: PaymentModalProps) {
  const [method, setMethod] = useState<'UPI' | 'Card' | 'NetBanking'>('UPI');
  const [upiRef, setUpiRef] = useState('');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [paidFee, setPaidFee] = useState<FeeRecordItem | null>(null);

  const upiDeepLink = `upi://pay?pa=${encodeURIComponent(settings.upiId)}&pn=${encodeURIComponent(
    settings.schoolName
  )}&am=${fee.amount}&cu=INR&tn=${encodeURIComponent(`${fee.title} - ${fee.rollNumber || ''}`)}`;

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    setProcessing(true);
    setError(null);
    try {
      const res = await apiFetch<{ fee: FeeRecordItem }>(`/api/fees/${fee.id}/pay`, {
        method: 'POST',
        requireAuth: true,
        body: JSON.stringify({
          paymentMethod: method,
          upiReference: upiRef.trim(),
        }),
      });
      setPaidFee(res.fee);
      onSuccess(res.fee);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment failed');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl max-w-md w-full border border-slate-200 shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h3 className="font-display font-bold text-slate-900">Online Fee Payment</h3>
            <p className="text-xs text-slate-500">{fee.studentName} · {fee.rollNumber}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
            aria-label="Close payment modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {paidFee ? (
          <div className="p-6 text-center space-y-4">
            <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
            <div>
              <h4 className="font-display text-lg font-bold text-slate-900">
                Payment Successful
              </h4>
              <p className="text-sm text-slate-600 mt-1">
                Receipt <span className="font-mono font-semibold">{paidFee.receiptNumber}</span>{' '}
                has been generated and confirmed via WhatsApp.
              </p>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 text-left text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500">Amount Paid</span>
                <span className="font-mono font-semibold text-slate-900">
                  {formatCurrency(paidFee.paidAmount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Method</span>
                <span className="font-semibold text-slate-900">{paidFee.paymentMethod}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Transaction ID</span>
                <span className="font-mono text-slate-900">{paidFee.transactionId}</span>
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => downloadFeeReceiptPdf(paidFee, settings)}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
              >
                <Download className="w-4 h-4" />
                Download Receipt PDF
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handlePay} className="p-6 space-y-5">
            <div className="bg-blue-50 border border-blue-100 rounded-lg p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-blue-800 font-medium">{fee.title}</p>
                <p className="text-xs text-slate-500 mt-0.5">Due {fee.dueDate}</p>
              </div>
              <p className="font-mono text-xl font-bold text-blue-900 tabular-nums">
                {formatCurrency(fee.amount)}
              </p>
            </div>

            {error && (
              <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg p-3">
                {error}
              </p>
            )}

            <div>
              <p className="text-xs font-semibold text-slate-700 mb-2">Select Payment Method</p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'UPI', label: 'UPI', icon: Smartphone },
                    { id: 'Card', label: 'Card', icon: CreditCard },
                    { id: 'NetBanking', label: 'NetBanking', icon: Landmark },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setMethod(item.id)}
                      className={`flex flex-col items-center gap-1.5 py-3 px-2 rounded-lg border text-xs font-semibold transition-colors ${
                        method === item.id
                          ? 'border-blue-700 bg-blue-50 text-blue-800'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {method === 'UPI' && (
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">School Official UPI ID</span>
                  <span className="font-mono font-semibold text-slate-900">{settings.upiId}</span>
                </div>
                <a
                  href={upiDeepLink}
                  className="inline-block text-blue-700 font-semibold hover:underline"
                >
                  Open UPI App directly on mobile →
                </a>
                <div>
                  <label className="block text-slate-600 mb-1">
                    UTR / UPI Reference (Optional — auto-verified if blank)
                  </label>
                  <input
                    type="text"
                    value={upiRef}
                    onChange={(e) => setUpiRef(e.target.value)}
                    placeholder="e.g. 432981203412"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-mono text-xs focus:outline-none focus:border-blue-700"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={processing}
              className="w-full py-3 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors disabled:opacity-60"
            >
              {processing
                ? 'Confirming Payment...'
                : `Pay ${formatCurrency(fee.amount)} via ${method}`}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
