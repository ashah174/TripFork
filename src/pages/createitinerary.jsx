import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { EVENTS, track } from "../utils/analytics";
import {
  createItinerary,
  getItineraryById,
  updateItinerary,
} from "../services/api";
import {
  PlusCircle,
  MapPin,
  DollarSign,
  Utensils,
  Bus,
  BedDouble,
  NotebookPen,
  Footprints,
  Plus,
  Trash2,
  Camera,
  Wallet,
} from "lucide-react";
import { useItineraries } from "../context/ItineraryContext";
import { useAuth } from "../context/AuthContext";
import ImageUpload from "../components/imageupload";
import TagPicker from "../components/tagpicker";
import DayPhotosEditor from "../components/dayphotoseditor";
import DayPlacesEditor from "../components/dayplaceseditor";
import PdfImport from "../components/pdfimport";
import { DEFAULT_TRIP_IMAGE } from "../utils/images";
import { COST_CATEGORIES, formatCost, sumCosts } from "../utils/costs";
import LegalNote from "../components/legalnote";

const COST_ICONS = {
  activities: Footprints,
  food: Utensils,
  hotel: BedDouble,
  transportation: Bus,
  other: Wallet,
};

const emptyDay = () => ({
  activities: "",
  restaurants: "",
  transit: "",
  hotel: "",
  other: "",
  photos: [],
  places: [],
});

function CreateItinerary({ editMode = false }) {
  const { addItinerary, updateItineraryInState } = useItineraries();
  const navigate = useNavigate();
  const { id } = useParams();
  const { user, authReady, signInWithGoogle } = useAuth();
  const viewerUid = user?.uid;

  const [successMessage, setSuccessMessage] = useState("");
  const [saveError, setSaveError] = useState("");

  const [form, setForm] = useState({
    title: "",
    destination: "",
    // The estimate typed in by hand. Used when no category has an amount.
    cost: "",
    costs: {},
    image: "",
    description: "",
  });

  const [days, setDays] = useState([emptyDay()]);
  const [isPublic, setIsPublic] = useState(false);
  const [tags, setTags] = useState([]);
  const [beforeImport, setBeforeImport] = useState(null);

  // Reloads once sign-in resolves: a private trip isn't visible until then, and
  // copies always start private.
  useEffect(() => {
    let ignore = false;

    const loadItinerary = async () => {
      if (!editMode || !id) return;

      try {
        const response = await getItineraryById(id);
        if (ignore) return;

        const trip = response.data;

        setForm({
          title: trip.title || "",
          destination: trip.destination || "",
          cost: sumCosts(trip.costBreakdown) > 0 ? "" : trip.cost || "",
          costs: trip.costBreakdown || {},
          image: trip.image || "",
          description: trip.description || "",
        });

        setIsPublic(trip.isPublic || false);
        setTags(trip.tags || []);

        setDays(
          trip.days?.length
            ? trip.days.map((day) => ({
                activities: day.activities || "",
                restaurants: day.restaurants || "",
                transit: day.transit || "",
                hotel: day.hotel || "",
                other: day.other || day.notes || "",
                photos: day.photos || [],
                places: day.places || [],
              }))
            : [emptyDay()]
        );
      } catch (error) {
        console.error("Error loading itinerary:", error);
      }
    };

    loadItinerary();

    return () => {
      ignore = true;
    };
  }, [editMode, id, viewerUid]);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleCostChange = (key, value) => {
    setForm((prev) => ({ ...prev, costs: { ...prev.costs, [key]: value } }));
  };

  const categoryTotal = sumCosts(form.costs);
  const typedEstimate = Number(form.cost) || 0;

  const handleDayChange = (index, field, value) => {
    setDays((prev) =>
      prev.map((day, i) => (i === index ? { ...day, [field]: value } : day))
    );
  };

  const addDay = () => setDays((prev) => [...prev, emptyDay()]);

  const removeDay = (index) =>
    setDays((prev) => prev.filter((_, i) => i !== index));

  // Replaces the days and any trip details the PDF had. The photo and tags stay.
  const handleImport = (trip) => {
    setBeforeImport({ form, days });
    setForm((prev) => ({
      ...prev,
      title: trip.title || prev.title,
      destination: trip.destination || prev.destination,
      cost: trip.cost || prev.cost,
      // The PDF's total replaces amounts that added up to something else.
      costs: trip.cost ? {} : prev.costs,
      description: trip.description || prev.description,
    }));
    setDays(trip.days.map((day) => ({ ...emptyDay(), ...day })));
    track(EVENTS.PDF_IMPORTED);
  };

  const undoImport = () => {
    if (!beforeImport) return;
    setForm(beforeImport.form);
    setDays(beforeImport.days);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaveError("");

    // Keeps what's been typed: sign in first, then carry on saving.
    if (!user) {
      try {
        await signInWithGoogle();
      } catch {
        return;
      }
    }

    const newItinerary = {
      title: form.title,
      destination: form.destination,
      duration: days.length,
      cost: categoryTotal || typedEstimate,
      costBreakdown: form.costs,
      image: form.image || DEFAULT_TRIP_IMAGE,
      description: form.description,
      tags,
      isPublic: editMode ? isPublic : false,
      days: days.map((day, index) => ({
        dayNumber: index + 1,
        activities: day.activities,
        restaurants: day.restaurants,
        transit: day.transit,
        hotel: day.hotel,
        notes: day.other,
        photos: day.photos,
        places: day.places,
      })),
    };

    try {
      const response = editMode
        ? await updateItinerary(id, newItinerary)
        : await createItinerary(newItinerary);

        if (editMode) {
          updateItineraryInState(response.data);
        } else {
          addItinerary(response.data);
          track(EVENTS.TRIP_CREATED);
        }
        

      setSuccessMessage(
        editMode
          ? "Trip updated successfully!"
          : "Trip created successfully!"
      );

      setTimeout(() => {
        navigate("/my-itineraries");
      }, 1200);
    } catch (error) {
      console.error("Error saving itinerary:", error);
      // 403 explains why, e.g. the account is blocked or an admin hid the trip.
      setSaveError(
        (error.response?.status === 403 && error.response.data?.message) ||
          "Couldn't save your trip. Your changes are still here, so please try again."
      );
    }
  };

  return (
    <div className="page create-page">
      <section className="create-hero">
        <PlusCircle size={48} />
        <h1>{editMode ? "Edit Your Trip" : "Create Your Own Trip"}</h1>
        <p>
          {editMode
            ? "Update your travel plan and save your changes."
            : "Build a custom travel plan and share it with other travelers."}
        </p>
      </section>

      {successMessage && <div className="success-toast">{successMessage}</div>}

      <form className="itinerary-form" onSubmit={handleSubmit}>
        {authReady && !user && (
          <div className="form-notice">
            You can plan now and sign in when you save. Pinning places on the
            map needs you to sign in first.
            <LegalNote />
          </div>
        )}

        {!editMode && <PdfImport onImport={handleImport} onUndo={undoImport} />}

        <div className="form-section-label">Trip Details</div>

        <label>
          Trip Title
          <input
            type="text"
            name="title"
            placeholder="Ex: 5 Days in Paris"
            value={form.title}
            onChange={handleChange}
            required
          />
        </label>

        <label>
          Destination
          <div className="input-icon">
            <MapPin size={20} />
            <input
              type="text"
              name="destination"
              placeholder="Ex: Paris, France"
              value={form.destination}
              onChange={handleChange}
              required
            />
          </div>
        </label>

        <fieldset className="cost-fieldset">
          <legend>Trip Cost ($)</legend>
          <p className="cost-hint">
            Fill in what you know for the whole trip and we&apos;ll add it up, or
            skip to the end and enter one estimated total.
          </p>

          <div className="cost-fields">
            {COST_CATEGORIES.map(({ key, label }) => {
              const Icon = COST_ICONS[key];
              return (
                <label key={key} className="cost-field">
                  <span className="subfield-label">
                    <Icon size={15} aria-hidden="true" /> {label}
                  </span>
                  <input
                    type="number"
                    inputMode="decimal"
                    placeholder="Optional"
                    value={form.costs[key] ?? ""}
                    onChange={(e) => handleCostChange(key, e.target.value)}
                    min="0"
                    step="any"
                  />
                </label>
              );
            })}
          </div>

          <label className="cost-total">
            {categoryTotal > 0 ? "Total Cost" : "Estimated Total Cost"}
            <div className="input-icon">
              <DollarSign size={20} />
              <input
                type="number"
                inputMode="decimal"
                name="cost"
                placeholder="Ex: 1200"
                value={categoryTotal > 0 ? categoryTotal : form.cost}
                onChange={handleChange}
                readOnly={categoryTotal > 0}
                aria-describedby="cost-total-hint"
                min="0"
                step="any"
              />
            </div>
          </label>
          <p className="cost-hint" id="cost-total-hint" aria-live="polite">
            {categoryTotal > 0 && "Added up from the amounts above."}
            {categoryTotal > 0 &&
              typedEstimate > categoryTotal &&
              ` Your estimate was ${formatCost(typedEstimate)}. To keep it, put the remaining ${formatCost(
                Math.round((typedEstimate - categoryTotal) * 100) / 100
              )} in the categories above.`}
          </p>
        </fieldset>

        <ImageUpload
          value={form.image}
          onChange={(image) => setForm((prev) => ({ ...prev, image }))}
        />

        <label>
          Trip Overview
          <textarea
            name="description"
            placeholder="Give a short overview of your trip..."
            rows="3"
            value={form.description}
            onChange={handleChange}
          ></textarea>
        </label>

        <div className="tag-field">
          <span className="image-upload-label">Tags</span>
          <TagPicker selected={tags} onChange={setTags} />
        </div>

        <div className="form-section-label form-section-label--days">
          Day-by-Day Schedule
          <span className="form-section-sub">
            {" "}
            — {days.length} day{days.length !== 1 ? "s" : ""}
          </span>
        </div>

        {days.map((day, index) => (
          <div key={index} className="day-form-card">
            <div className="day-form-header">
              <span className="day-form-title">
                Day {index + 1}
                {index === 0 && <span className="required-tag"> Required</span>}
              </span>

              {index > 0 && (
                <button
                  type="button"
                  className="remove-day-btn"
                  onClick={() => removeDay(index)}
                >
                  <Trash2 size={14} /> Remove
                </button>
              )}
            </div>

            <div className="day-subfields">
              <label className="day-subfield">
                <span className="subfield-label">
                  <Footprints size={15} /> Activities
                </span>
                <textarea
                  placeholder="What will you do? (optional)"
                  rows="2"
                  value={day.activities}
                  onChange={(e) =>
                    handleDayChange(index, "activities", e.target.value)
                  }
                />
              </label>

              <label className="day-subfield">
                <span className="subfield-label">
                  <Utensils size={15} /> Restaurants
                </span>
                <textarea
                  placeholder="Where will you eat? (optional)"
                  rows="2"
                  value={day.restaurants}
                  onChange={(e) =>
                    handleDayChange(index, "restaurants", e.target.value)
                  }
                />
              </label>

              <label className="day-subfield">
                <span className="subfield-label">
                  <Bus size={15} /> Transit Info
                </span>
                <textarea
                  placeholder="Flights, trains, buses... (optional)"
                  rows="2"
                  value={day.transit}
                  onChange={(e) =>
                    handleDayChange(index, "transit", e.target.value)
                  }
                />
              </label>

              <label className="day-subfield">
                <span className="subfield-label">
                  <BedDouble size={15} /> Hotel / Accommodation
                </span>
                <textarea
                  placeholder="Where are you staying? (optional)"
                  rows="2"
                  value={day.hotel}
                  onChange={(e) =>
                    handleDayChange(index, "hotel", e.target.value)
                  }
                />
              </label>

              <label className="day-subfield">
                <span className="subfield-label">
                  <NotebookPen size={15} /> Other Notes
                </span>
                <textarea
                  placeholder="Anything else to note? (optional)"
                  rows="2"
                  value={day.other}
                  onChange={(e) =>
                    handleDayChange(index, "other", e.target.value)
                  }
                />
              </label>
            </div>

            <div className="day-extras">
              <div className="day-subfield">
                <span className="subfield-label">
                  <MapPin size={15} /> Places to pin on the map
                </span>
                <DayPlacesEditor
                  places={day.places}
                  near={form.destination}
                  onChange={(places) => handleDayChange(index, "places", places)}
                />
              </div>

              <div className="day-subfield">
                <span className="subfield-label">
                  <Camera size={15} /> Photos
                </span>
                <DayPhotosEditor
                  photos={day.photos}
                  onChange={(photos) => handleDayChange(index, "photos", photos)}
                />
              </div>
            </div>
          </div>
        ))}

        <button type="button" className="add-day-btn" onClick={addDay}>
          <Plus size={18} /> Add Day {days.length + 1}
        </button>

        {saveError && <p className="form-error">{saveError}</p>}

        <button type="submit" className="submit-itinerary-btn">
          {authReady && !user
            ? "Sign in and save"
            : editMode
              ? "Update Trip"
              : "Save Trip"}
        </button>
      </form>
    </div>
  );
}

export default CreateItinerary;