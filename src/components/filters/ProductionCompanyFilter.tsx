import { useState } from "react";
import { Dropdown } from "./Dropdown";

/**
 * ProductionCompanyFilter component props
 */
type ProductionCompanyFilterProps = {
  /** Available production companies */
  availableProductionCompanies: string[];
  /** Selected production company */
  selectedProductionCompany: string | null;
  /** Production company change handler */
  onProductionCompanyChange: (company: string | null) => void;
};

/**
 * ProductionCompanyFilter component
 * Provides production company filtering with search
 */
export function ProductionCompanyFilter({
  availableProductionCompanies,
  selectedProductionCompany,
  onProductionCompanyChange,
}: ProductionCompanyFilterProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const handleClear = () => {
    onProductionCompanyChange(null);
  };

  const filteredProductionCompanies = availableProductionCompanies.filter(
    (company) =>
      company.toLowerCase().includes(searchQuery.toLowerCase().trim())
  );

  return (
    <Dropdown
      label="Production Company"
      displayText={selectedProductionCompany || "All Companies"}
      isOpen={isOpen}
      onToggle={() => {
        setIsOpen(!isOpen);
        if (!isOpen) {
          setSearchQuery("");
        }
      }}
      showClear={selectedProductionCompany !== null}
      onClear={handleClear}
      disabled={availableProductionCompanies.length === 0}
      searchable={true}
    >
      {isOpen && (
        <>
          {availableProductionCompanies.length > 0 ? (
            <>
              <div className="filters__dropdown-search">
                <input
                  type="text"
                  className="filters__dropdown-search-input input-primary"
                  placeholder="Search companies..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onClick={(e) => e.stopPropagation()}
                  autoFocus
                />
              </div>
              <button
                type="button"
                className={`filters__dropdown-option ${
                  selectedProductionCompany === null
                    ? "filters__dropdown-option--selected"
                    : ""
                }`}
                onClick={() => {
                  onProductionCompanyChange(null);
                  setIsOpen(false);
                  setSearchQuery("");
                }}
              >
                All Companies
              </button>
              {filteredProductionCompanies.length > 0 ? (
                filteredProductionCompanies.map((company) => (
                  <button
                    key={company}
                    type="button"
                    className={`filters__dropdown-option ${
                      selectedProductionCompany === company
                        ? "filters__dropdown-option--selected"
                        : ""
                    }`}
                    onClick={() => {
                      onProductionCompanyChange(company);
                      setIsOpen(false);
                      setSearchQuery("");
                    }}
                  >
                    {company}
                  </button>
                ))
              ) : (
                <div className="filters__dropdown-empty">No companies found</div>
              )}
            </>
          ) : (
            <div className="filters__dropdown-empty">
              No production companies available in your library
            </div>
          )}
        </>
      )}
    </Dropdown>
  );
}

