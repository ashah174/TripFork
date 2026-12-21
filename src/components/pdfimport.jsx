import { useRef, useState } from "react";
import { FileUp, Loader2, Undo2 } from "lucide-react";
import { parseItinerary } from "../utils/parseitinerary";

const MAX_FILE_MB = 25;

function errorMessage(error) {
  if (error?.name === "PasswordException") {
    return "This PDF is password protected. Save a copy without the password and try again.";
  }
  if (error?.name === "InvalidPDFException") {
    return "This file couldn't be opened. Check that it's a PDF and try again.";
  }
  return "Couldn't read that PDF. Please try again, or fill in the form below.";
}

function joinList(items) {
  if (items.length < 2) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

// Reads an itinerary PDF on this device and hands the result to the form.
// onImport(trip) fills the form in and onUndo() puts it back as it was.
function PdfImport({ onImport, onUndo }) {
  const fileInput = useRef(null);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setError("");
    if (file.size > MAX_FILE_MB * 1024 * 1024) {
      setError(`That PDF is too large. The limit is ${MAX_FILE_MB} MB.`);
      return;
    }

    setReading(true);
    try {
      const { readPdfLines } = await import("../utils/readpdf");
      const lines = await readPdfLines(file);
      if (!lines.length) {
        setError(
          "There's no readable text in this PDF. It may be a scan or a photo, so you'll need to fill in the form below."
        );
        return;
      }
      const trip = parseItinerary(lines);
      onImport(trip);
      setResult(trip);
    } catch (readError) {
      console.error("PDF import failed:", readError);
      setError(errorMessage(readError));
    } finally {
      setReading(false);
    }
  };

  const undo = () => {
    onUndo();
    setResult(null);
  };

  const missing = result
    ? [
        !result.title && "a title",
        !result.destination && "a destination",
        !result.cost && "a cost",
      ].filter(Boolean)
    : [];

  return (
    <div className="pdf-import">
      <div className="pdf-import-row">
        <div>
          <p className="pdf-import-title">Already have an itinerary?</p>
          <p className="pdf-import-text">
            Upload a PDF and we&apos;ll fill in the form for you to edit. The file stays on
            your device.
          </p>
        </div>
        <button
          type="button"
          className="image-upload-btn"
          onClick={() => fileInput.current?.click()}
          disabled={reading}
        >
          {reading ? (
            <>
              <Loader2 size={18} className="spin" /> Reading...
            </>
          ) : (
            <>
              <FileUp size={18} /> {result ? "Upload another PDF" : "Upload PDF"}
            </>
          )}
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="application/pdf,.pdf"
          aria-label="Itinerary PDF"
          hidden
          onChange={handleFile}
        />
      </div>

      <div aria-live="polite">
        {error && <p className="form-error">{error}</p>}

        {result && (
          <div className="pdf-import-result">
            <p>
              <strong>
                {result.foundDays
                  ? `Filled in ${result.days.length} day${result.days.length !== 1 ? "s" : ""}.`
                  : "We couldn't tell the days apart, so everything is in Day 1."}
              </strong>{" "}
              Check each field below before you save. Nothing is saved yet.
            </p>
            {missing.length > 0 && (
              <p>
                The PDF didn&apos;t give us {joinList(missing)}
                {result.otherCurrency && " in dollars"}, so add what you can.
              </p>
            )}
            <p>
              {result.removed.length > 0 && `We left out ${joinList(result.removed)}. `}
              Look for any other private details before you make this trip public.
            </p>
            {result.leftovers.length > 0 && (
              <details>
                <summary>Text we didn&apos;t place ({result.leftovers.length})</summary>
                <ul>
                  {result.leftovers.map((text, index) => (
                    <li key={index}>{text}</li>
                  ))}
                </ul>
              </details>
            )}
            <button type="button" className="image-upload-link" onClick={undo}>
              <Undo2 size={15} /> Undo import
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default PdfImport;
