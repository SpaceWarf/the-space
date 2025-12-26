import { useState } from "react";
import { Dropdown } from "./Dropdown";

/**
 * ProductionCountryFilter component props
 */
type ProductionCountryFilterProps = {
  /** Available production countries */
  availableProductionCountries: string[];
  /** Selected production country */
  selectedProductionCountry: string | null;
  /** Production country change handler */
  onProductionCountryChange: (country: string | null) => void;
};

/**
 * ProductionCountryFilter component
 * Provides production country filtering with search
 */
export function ProductionCountryFilter({
  availableProductionCountries,
  selectedProductionCountry,
  onProductionCountryChange,
}: ProductionCountryFilterProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const handleClear = () => {
    onProductionCountryChange(null);
  };

  const filteredProductionCountries = availableProductionCountries.filter(
    (country) =>
      country.toLowerCase().includes(searchQuery.toLowerCase().trim())
  );

  return (
    <Dropdown
      label="Production Country"
      displayText={selectedProductionCountry || "All Countries"}
      isOpen={isOpen}
      onToggle={() => {
        setIsOpen(!isOpen);
        if (!isOpen) {
          setSearchQuery("");
        }
      }}
      showClear={selectedProductionCountry !== null}
      onClear={handleClear}
      disabled={availableProductionCountries.length === 0}
      searchable={true}
    >
      {isOpen && (
        <>
          {availableProductionCountries.length > 0 ? (
            <>
              <div className="filters__dropdown-search">
                <input
                  type="text"
                  className="filters__dropdown-search-input input-primary"
                  placeholder="Search countries..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onClick={(e) => e.stopPropagation()}
                  autoFocus
                />
              </div>
              <button
                type="button"
                className={`filters__dropdown-option ${
                  selectedProductionCountry === null
                    ? "filters__dropdown-option--selected"
                    : ""
                }`}
                onClick={() => {
                  onProductionCountryChange(null);
                  setIsOpen(false);
                  setSearchQuery("");
                }}
              >
                All Countries
              </button>
              {filteredProductionCountries.length > 0 ? (
                filteredProductionCountries.map((country) => (
                  <button
                    key={country}
                    type="button"
                    className={`filters__dropdown-option ${
                      selectedProductionCountry === country
                        ? "filters__dropdown-option--selected"
                        : ""
                    }`}
                    onClick={() => {
                      onProductionCountryChange(country);
                      setIsOpen(false);
                      setSearchQuery("");
                    }}
                  >
                    {country}
                  </button>
                ))
              ) : (
                <div className="filters__dropdown-empty">No countries found</div>
              )}
            </>
          ) : (
            <div className="filters__dropdown-empty">
              No production countries available in your library
            </div>
          )}
        </>
      )}
    </Dropdown>
  );
}

