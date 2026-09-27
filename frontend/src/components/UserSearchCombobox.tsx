import { KeyboardEvent, useEffect, useId, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";

import { UserSearchResult } from "../types";

type Props = {
  ariaLabel?: string;
  excludedEmails: Set<string>;
  getCandidateBadge?: (user: UserSearchResult) => { label: string; description: string } | null;
  placeholder: string;
  searchUsers: (query: string) => Promise<UserSearchResult[]>;
  onSelect: (email: string) => void;
};

export function UserSearchCombobox({ ariaLabel, excludedEmails, getCandidateBadge, placeholder, searchUsers, onSelect }: Props) {
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const requestIdRef = useRef(0);
  const searchUsersRef = useRef(searchUsers);
  searchUsersRef.current = searchUsers;
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [candidates, setCandidates] = useState<UserSearchResult[]>([]);

  const visibleCandidates = candidates.filter((user) => !excludedEmails.has(user.email));

  useEffect(() => {
    if (!isOpen) return;
    if (!query.trim()) {
      requestIdRef.current += 1;
      setCandidates([]);
      setIsLoading(false);
      return;
    }

    const timeoutId = window.setTimeout(async () => {
      const requestId = requestIdRef.current + 1;
      requestIdRef.current = requestId;
      setIsLoading(true);
      try {
        const users = await searchUsersRef.current(query);
        if (requestId !== requestIdRef.current) return;
        setCandidates(users);
        setActiveIndex(0);
      } catch {
        if (requestId === requestIdRef.current) setCandidates([]);
      } finally {
        if (requestId === requestIdRef.current) setIsLoading(false);
      }
    }, 150);

    return () => window.clearTimeout(timeoutId);
  }, [isOpen, query]);

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setIsOpen(false);
    }

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, []);

  function selectUser(email: string) {
    onSelect(email);
    setQuery("");
    setIsOpen(false);
    setCandidates([]);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setIsOpen(true);
      setActiveIndex((current) => (visibleCandidates.length ? (current + 1) % visibleCandidates.length : 0));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setIsOpen(true);
      setActiveIndex((current) =>
        visibleCandidates.length ? (current - 1 + visibleCandidates.length) % visibleCandidates.length : 0,
      );
    } else if (event.key === "Enter") {
      event.preventDefault();
      const active = visibleCandidates[activeIndex];
      if (isOpen && active) selectUser(active.email);
    } else if (event.key === "Escape") {
      setIsOpen(false);
    }
  }

  return (
    <div className="user-combobox" ref={rootRef}>
      <div className="user-combobox-field">
        <input
          aria-label={ariaLabel}
          aria-autocomplete="list"
          aria-controls={listId}
          aria-expanded={isOpen}
          autoComplete="off"
          placeholder={placeholder}
          role="combobox"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
        />
        <button
          aria-label="Show matching registered users"
          className="user-combobox-toggle"
          type="button"
          onClick={() => setIsOpen((current) => !current)}
          onMouseDown={(event) => event.preventDefault()}
        >
          <ChevronDown size={16} />
        </button>
      </div>
      {isOpen && (
        <ul className="user-combobox-menu" id={listId} role="listbox">
          {isLoading && !visibleCandidates.length && <li className="user-combobox-empty">Searching...</li>}
          {!isLoading && !visibleCandidates.length && (
            <li className="user-combobox-empty">
              {query.trim() ? "No matching registered users" : "Type a name or email to search"}
            </li>
          )}
          {visibleCandidates.map((user, index) => {
            const badge = getCandidateBadge?.(user);
            return (
              <li key={user.id} role="presentation">
                <button
                  aria-selected={index === activeIndex}
                  className={index === activeIndex ? "user-combobox-option active" : "user-combobox-option"}
                  role="option"
                  type="button"
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => selectUser(user.email)}
                >
                  <span className="user-combobox-option-person">
                    <span>{user.email}</span>
                    {user.display_name !== user.email && <small>{user.display_name}</small>}
                  </span>
                  {badge && (
                    <>
                      <span className="user-combobox-badge" aria-label={`${badge.label}. ${badge.description}`}>
                        {badge.label}
                      </span>
                      <span className="user-combobox-tooltip" role="tooltip">{badge.description}</span>
                    </>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
