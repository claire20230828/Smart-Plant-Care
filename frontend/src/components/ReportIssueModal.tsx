import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  createObservation,
  type ObservationSeverity,
} from "../api/observations";
import type { Plant } from "../api/plants";

const SEVERITY_OPTIONS: { value: ObservationSeverity; label: string }[] = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Moderate" },
  { value: "high", label: "High" },
];

function dateInputValue(daysFromToday: number): string {
  const date = new Date();
  date.setDate(date.getDate() + daysFromToday);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

type ReportIssueModalProps = {
  plant: Plant | null;
  onClose: () => void;
};

function ReportIssueModal({ plant, onClose }: ReportIssueModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const navigate = useNavigate();
  const open = plant !== null;

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [severity, setSeverity] = useState<ObservationSeverity>("medium");
  const [nextCheck, setNextCheck] = useState(dateInputValue(7));
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle("");
    setDescription("");
    setSeverity("medium");
    setNextCheck(dateInputValue(7));
    setSubmitError(null);
  }, [open, plant]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    try {
      if (open && !dialog.open) dialog.showModal();
      else if (!open && dialog.open) dialog.close();
    } catch {
      /* showModal twice in Strict Mode — ignore */
    }
  }, [open]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!plant) return;
    setSubmitError(null);

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setSubmitError("Please enter a title for this issue.");
      return;
    }
    if (!nextCheck) {
      setSubmitError("Please choose the next check date.");
      return;
    }

    setSubmitting(true);
    try {
      await createObservation({
        plant_id: plant.id,
        title: trimmedTitle,
        description: description.trim(),
        severity,
        next_check_date: nextCheck,
      });
      onClose();
      navigate("/observations");
    } catch (error) {
      console.error("Error reporting issue:", error);
      const message =
        error instanceof Error && error.message.trim()
          ? error.message
          : "Could not save this observation.";
      setSubmitError(message.length > 500 ? `${message.slice(0, 500)}…` : message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="plant-dialog-shell"
      aria-labelledby="report-issue-title"
      onClose={onClose}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div
        className="modal-backdrop modal-backdrop-dialog"
        role="presentation"
        onClick={(event) => {
          if (event.target === event.currentTarget) onClose();
        }}
      >
        <div className="plant-modal" onClick={(event) => event.stopPropagation()}>
          <div className="modal-header">
            <div className="modal-header-title">
              <h2 id="report-issue-title">Report Issue</h2>
              {plant ? <p>{plant.nickname}</p> : null}
            </div>
            <button
              type="button"
              className="close-button"
              onClick={onClose}
              aria-label="Close dialog"
            >
              ×
            </button>
          </div>

          <form className="modal-form" onSubmit={handleSubmit}>
            {submitError ? (
              <p className="modal-form-error" role="alert">
                {submitError}
              </p>
            ) : null}

            <label>
              Issue title
              <input
                type="text"
                placeholder="e.g. Yellowing leaves"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
              />
            </label>

            <label>
              What did you notice?
              <textarea
                placeholder="Describe the leaves, soil, or anything that changed."
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
            </label>

            <div className="form-row">
              <label>
                Severity
                <select
                  value={severity}
                  onChange={(event) =>
                    setSeverity(event.target.value as ObservationSeverity)
                  }
                >
                  {SEVERITY_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Next check
                <input
                  type="date"
                  value={nextCheck}
                  onChange={(event) => setNextCheck(event.target.value)}
                />
              </label>
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="secondary-button"
                disabled={submitting}
                onClick={onClose}
              >
                Cancel
              </button>
              <button type="submit" className="save-button" disabled={submitting}>
                {submitting ? "Saving…" : "Start observation"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </dialog>
  );
}

export default ReportIssueModal;
