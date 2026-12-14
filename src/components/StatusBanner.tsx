import type { StatusBannerState } from "../types";

interface Props {
  status: StatusBannerState;
}

const TONE_FLAG: Record<StatusBannerState["tone"], string> = {
  working: "Reading",
  ready: "Linked",
  warning: "Note",
  error: "Fault",
};

export function StatusBanner({ status }: Props) {
  return (
    <div className={`status status--${status.tone}`} role="status" aria-live="polite">
      <span className="status__flag">{TONE_FLAG[status.tone]}</span>
      <div>
        <div className="status__title">{status.title}</div>
        {status.detail ? <p className="status__detail">{status.detail}</p> : null}
      </div>
      {status.hint ? <div className="status__hint">{status.hint}</div> : null}
    </div>
  );
}
