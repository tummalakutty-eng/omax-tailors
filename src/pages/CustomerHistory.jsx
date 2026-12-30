import { useEffect, useRef, useState } from "react";
import { Plus, Search, UserRound, X } from "lucide-react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  getCustomerDetails,
  listCustomersPage,
} from "../services/customerService";
import { decimalToFraction } from "../utils/measurementUtils";

function displayMeasurement(value) {
  return value == null || value === "" ? "—" : `${decimalToFraction(value)} in`;
}

function MeasurementGrid({ profile }) {
  return (
    <div className="omax-modal-measurements">
      {[1, 2, 3, 4, 5, 6].map((number) => (
        <div key={number}><span>Measurement {number}</span><strong>{displayMeasurement(profile?.[`measurement_${number}`])}</strong></div>
      ))}
    </div>
  );
}

export default function CustomerHistory() {
  const navigate = useNavigate();
  const location = useLocation();
  const { customerId } = useParams();
  const [searchParams] = useSearchParams();
  const searchInput = useRef(null);
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modal, setModal] = useState(null);
  const [modalLoading, setModalLoading] = useState(false);
  const pageSize = 50;

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const result = await listCustomersPage(search, page, pageSize);
        if (active) {
          setCustomers(result.rows);
          setTotal(result.total);
        }
      } catch (loadError) {
        if (active) setError(loadError.message || "Unable to load customers.");
      } finally {
        if (active) setLoading(false);
      }
    }
    const timeout = window.setTimeout(load, 250);
    return () => {
      active = false;
      window.clearTimeout(timeout);
    };
  }, [search, page]);

  useEffect(() => {
    if (searchParams.get("focus") === "search") searchInput.current?.focus();
  }, [searchParams]);

  useEffect(() => {
    if (!customerId) {
      setModal(null);
      return;
    }
    let active = true;
    async function loadModal() {
      setModalLoading(true);
      setError("");
      try {
        const details = await getCustomerDetails(customerId);
        if (active) setModal(details);
      } catch (loadError) {
        if (active) setError(loadError.message || "Unable to load customer details.");
      } finally {
        if (active) setModalLoading(false);
      }
    }
    loadModal();
    return () => { active = false; };
  }, [customerId]);

  useEffect(() => {
    function closeOnEscape(event) {
      if (event.key === "Escape" && customerId) navigate("/customers", { replace: true });
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [customerId, navigate]);

  function closeModal() {
    navigate("/customers", { replace: true });
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="omax-customers">
      <div className="page-heading">
        <div><h1>Customers</h1><p>Search and manage customer records</p></div>
        <button className="primary-button" onClick={() => navigate("/customers/new")}><Plus size={18} />Add Customer</button>
      </div>
      {location.state?.notice && <div className="alert success" role="status">{location.state.notice}</div>}
      {error && <div className="alert error" role="alert">{error}</div>}
      <section className="omax-search-panel">
        <div className="omax-search-box"><Search size={20} /><input ref={searchInput} value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search by customer name or phone number" /></div>
      </section>
      {loading ? <div className="loading-state"><div className="spinner" />Loading customers...</div> : customers.length ? (
        <div className="omax-customer-grid">
          {customers.map((row) => (
            <button className="omax-customer-card" key={row.customer_id} onClick={() => navigate(`/customers/${row.customer_id}`)}>
              <span className="omax-customer-avatar">{(row.customer_name || "C").charAt(0).toUpperCase()}</span>
              <span className="omax-customer-main"><strong>{row.customer_name || "Unnamed customer"}</strong><small>{row.phone_number || "—"}</small></span>
              <span className="omax-customer-counts"><span><b>{row.shirt_quantity}</b> Shirts</span><span><b>{row.pant_quantity}</b> Pants</span></span>
            </button>
          ))}
        </div>
      ) : (
        <div className="omax-empty-state"><UserRound /><h3>No customers found</h3><p>{search ? "Try a different name or phone number." : "Add a customer to get started."}</p></div>
      )}
      {total > pageSize && <div className="omax-pagination"><button className="secondary-button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button><span>Page {page} of {totalPages}</span><button className="secondary-button" disabled={page >= totalPages} onClick={() => setPage((value) => value + 1)}>Next</button></div>}

      {customerId && (
        <div className="omax-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && closeModal()}>
          <section className="omax-modal" role="dialog" aria-modal="true" aria-label="Customer details">
            <button className="omax-modal-close" type="button" onClick={closeModal} aria-label="Close customer details"><X /></button>
            {modalLoading ? <div className="loading-state"><div className="spinner" />Loading customer details...</div> : modal && (
              <>
                <header className="omax-modal-header"><span className="omax-customer-avatar">{(modal.customer?.customer_name || "C").charAt(0).toUpperCase()}</span><div><h2>{modal.customer?.customer_name || "Unnamed customer"}</h2><p>{modal.customer?.phone_number || "—"}</p></div></header>
                {modal.quantities.shirt_quantity > 0 && <section className="omax-modal-garment"><div className="omax-modal-garment-heading"><h3>Shirt Details</h3><span>{modal.quantities.shirt_quantity} Shirt{modal.quantities.shirt_quantity === 1 ? "" : "s"}</span></div><MeasurementGrid profile={modal.profiles.shirt} /><div className="omax-modal-options"><span>Design: <b>{modal.profiles.shirt.design_type || "—"}</b></span><span>Inner Pocket: <b>{modal.profiles.shirt.inner_pocket || "—"}</b></span><span>Sleeve: <b>{modal.profiles.shirt.sleeve_type || "—"}</b></span></div></section>}
                {modal.quantities.pant_quantity > 0 && <section className="omax-modal-garment"><div className="omax-modal-garment-heading"><h3>Pant Details</h3><span>{modal.quantities.pant_quantity} Pant{modal.quantities.pant_quantity === 1 ? "" : "s"}</span></div><MeasurementGrid profile={modal.profiles.pant} /><div className="omax-modal-options"><span>Inner Pocket: <b>{modal.profiles.pant.inner_pocket || "—"}</b></span><span>Pocket Position: <b>{modal.profiles.pant.pocket_position || "—"}</b></span></div></section>}
                {!modal.quantities.shirt_quantity && !modal.quantities.pant_quantity && <p className="muted">No garment details have been saved.</p>}
                <button className="primary-button omax-modal-close-button" type="button" onClick={closeModal}>Close</button>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
