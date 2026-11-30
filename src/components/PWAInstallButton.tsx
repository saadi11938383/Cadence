import {CheckCircle2, Download, Share, X} from 'lucide-react';
import {useState} from 'react';
import {usePWAInstall} from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'card';
}

export function PWAInstallButton({variant = 'compact'}: PWAInstallButtonProps) {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'card') {
      return (
        <div className="flex items-center gap-3 text-sm text-[#A8DAB5]">
          <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
          <span>Installed as standalone app</span>
        </div>
      );
    }
    return null;
  }

  const handleTrigger = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  if (variant === 'compact') {
    if (!isInstallable && !isIOS) return null;
    return (
      <>
        <button
          type="button"
          onClick={handleTrigger}
          className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#232732] px-3.5 py-2 text-xs font-medium text-[#E6E8EE] border border-white/[0.08] hover:bg-[#2A2F3D] active:scale-[0.98] transition whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4 text-[#A8DAB5]" aria-hidden="true" />
          <span>Install App</span>
        </button>
        {showGuide && <InstallGuideModal isIOS={isIOS} onClose={() => setShowGuide(false)} />}
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={handleTrigger}
        className="w-full min-h-[48px] inline-flex items-center justify-center gap-2.5 rounded-2xl bg-[#A8DAB5] px-5 py-3 text-sm font-semibold text-[#0B2E19] hover:bg-[#B8E4C4] active:scale-[0.98] transition whitespace-nowrap"
      >
        <Download className="w-4 h-4" aria-hidden="true" />
        <span>{isInstallable ? 'Install Cadence App' : isIOS ? 'How to Install on iOS' : 'Add to Home Screen'}</span>
      </button>
      {showGuide && <InstallGuideModal isIOS={isIOS} onClose={() => setShowGuide(false)} />}
    </>
  );
}

function InstallGuideModal({isIOS, onClose}: {isIOS: boolean; onClose: () => void}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-guide-title"
    >
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#1A1D24] border border-white/[0.08] p-6 pb-8 sm:pb-6 shadow-2xl">
        <div className="w-10 h-1.5 bg-white/15 rounded-full mx-auto mb-5 sm:hidden" />
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 id="install-guide-title" className="text-lg font-display font-semibold text-[#E6E8EE]">
              {isIOS ? 'Install on iPhone or iPad' : 'Install Cadence on Android or Desktop'}
            </h3>
            <p className="mt-1.5 text-sm text-[#9BA3B4]">
              Run Cadence full-screen with offline access and fast home-screen launch.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close install instructions"
            className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-xl text-[#9BA3B4] hover:text-[#E6E8EE] hover:bg-white/[0.06] transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <ol className="mt-5 space-y-3 text-sm text-[#E6E8EE]">
          {isIOS ? (
            <>
              <li className="flex items-start gap-3">
                <span className="font-mono text-xs text-[#A8DAB5] mt-0.5">01</span>
                <span>
                  Tap the <Share className="inline w-4 h-4 mx-0.5 text-[#A8C7FA]" aria-hidden="true" />{' '}
                  <strong>Share</strong> button in your Safari toolbar.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="font-mono text-xs text-[#A8DAB5] mt-0.5">02</span>
                <span>
                  Scroll down and tap <strong>Add to Home Screen</strong>.
                </span>
              </li>
            </>
          ) : (
            <>
              <li className="flex items-start gap-3">
                <span className="font-mono text-xs text-[#A8DAB5] mt-0.5">01</span>
                <span>
                  Open your browser menu (<strong>⋮</strong> in Chrome on Android) or click the install icon in your desktop address bar.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="font-mono text-xs text-[#A8DAB5] mt-0.5">02</span>
                <span>
                  Choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                </span>
              </li>
            </>
          )}
        </ol>

        <button
          type="button"
          onClick={onClose}
          className="mt-6 w-full min-h-[48px] rounded-2xl bg-[#232732] text-sm font-medium text-[#E6E8EE] hover:bg-[#2A2F3D] transition"
        >
          Got It
        </button>
      </div>
    </div>
  );
}
