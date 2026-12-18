import { useEffect, useRef } from 'react';
import { Alert as AmplifyAlert, Badge as AmplifyBadge } from '@aws-amplify/ui-react';
import { CloudCog, ShieldCheck, X } from 'lucide-react';
import { getAwsReadinessSummary, isCognitoConfigured } from '../services/awsConfig';

export default function AwsReadinessModal({ open, onClose, dataSource }) {
  const dialogRef = useRef(null);
  const services = getAwsReadinessSummary(dataSource);
  const cognitoConfigured = isCognitoConfigured();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby="aws-readiness-title"
      className="w-[min(94vw,42rem)] rounded-xl border border-[#B9DDEB] bg-white p-0 shadow-xl backdrop:bg-[#1C2B22]/40"
    >
      <div className="flex items-center justify-between border-b border-[#B9DDEB] bg-[#EAF4F7] px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#B9DDEB] text-[#244D36]">
            <CloudCog className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 id="aws-readiness-title" className="text-[16px] font-semibold text-[#244D36]">
              AWS Integration Readiness
            </h2>
            <p className="text-[12px] text-[#1C2B22]/75">
              Services remain in demo/prepared state until provisioned and verified.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close AWS readiness dialog"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#B9DDEB] bg-white text-[#244D36] hover:bg-[#EAF4F7]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="max-h-[72dvh] space-y-4 overflow-y-auto p-5 text-[13px]">
        <AmplifyAlert
          variation={dataSource === 'live' ? 'success' : 'info'}
          heading={
            dataSource === 'live'
              ? 'Backend API Connected'
              : 'Offline-Safe Demo Mode Active'
          }
        >
          {dataSource === 'live'
            ? 'Receiving live responses from your configured API Gateway endpoint.'
            : 'No live API Gateway or Cognito credentials are configured. Mock forecasts and demo state are active. AWS service charges may apply depending on usage when deployed.'}
        </AmplifyAlert>

        <ul className="divide-y divide-[#D5E4DA] rounded-xl border border-[#D5E4DA] bg-white">
          {services.map((item) => (
            <li
              key={item.service}
              className="flex flex-col justify-between gap-2 px-4 py-2.5 sm:flex-row sm:items-center"
            >
              <div>
                <p className="text-[13px] font-semibold text-[#244D36]">{item.service}</p>
                <p className="text-[12px] text-[#1C2B22]/75">{item.purpose}</p>
              </div>
              <AmplifyBadge
                variation={
                  item.connected ? 'success' : item.configured ? 'info' : 'warning'
                }
                size="small"
              >
                {item.statusLabel}
              </AmplifyBadge>
            </li>
          ))}
        </ul>

        <div className="rounded-xl border border-[#B9DDEB] bg-[#EAF4F7] p-3.5 text-[12px] text-[#1C2B22]">
          <div className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#244D36]" aria-hidden="true" />
            <div>
              <p className="font-semibold text-[#244D36]">
                Amazon Cognito Auth ({cognitoConfigured ? 'Pool Configured' : 'Prepared in awsConfig.js'})
              </p>
              <p className="mt-0.5">
                Set <code>VITE_COGNITO_USER_POOL_ID</code> and{' '}
                <code>VITE_COGNITO_USER_POOL_CLIENT_ID</code> in <code>.env</code> to enable live
                farmer login.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="flex justify-end border-t border-[#D5E4DA] bg-[#EAF4F7] px-5 py-3">
        <button
          type="button"
          onClick={onClose}
          className="fg-btn inline-flex items-center rounded-full bg-[#4A6B1F] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#3C5818]"
        >
          Done
        </button>
      </div>
    </dialog>
  );
}
