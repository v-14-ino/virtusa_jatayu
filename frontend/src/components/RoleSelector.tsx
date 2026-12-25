import { useEffect, useMemo, useState } from 'react';
import { Check, Loader2, Plus, Search, Sparkles, X } from 'lucide-react';
import type {
  Role,
  RoleMatchType,
  RoleRequiredSkill,
  RoleResolveResult,
  Skill,
} from '../types';

interface RoleSelectorProps {
  initialRoles: Role[];
  skills: Skill[];
  currentRole: Role | null;
  searchRoles: (query: string) => Promise<Role[]>;
  resolveRole: (
    roleText: string,
    dryRun?: boolean,
    manualSkillIds?: number[]
  ) => Promise<RoleResolveResult>;
  onConfirmRole: (
    resolved: RoleResolveResult,
    manualSkillIds?: number[]
  ) => void;
  disabled?: boolean;
}

const MATCH_BADGE_STYLES: Record<RoleMatchType, string> = {
  exact: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  alias: 'bg-sky-50 text-sky-800 border-sky-200',
  fuzzy: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  inferred: 'bg-amber-50 text-amber-800 border-amber-200',
  unknown: 'bg-rose-50 text-rose-800 border-rose-200',
};

export function RoleSelector({
  initialRoles,
  skills,
  currentRole,
  searchRoles,
  resolveRole,
  onConfirmRole,
  disabled = false,
}: RoleSelectorProps) {
  const [query, setQuery] = useState(currentRole?.role_name ?? '');
  const [results, setResults] = useState<Role[]>(initialRoles);
  const [searching, setSearching] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [resolveError, setResolveError] = useState<string | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [preview, setPreview] = useState<RoleResolveResult | null>(null);
  const [selectedSkills, setSelectedSkills] = useState<RoleRequiredSkill[]>([]);
  const [skillFilter, setSkillFilter] = useState('');

  const trimmedQuery = query.trim();

  useEffect(() => {
    setResults(initialRoles);
  }, [initialRoles]);

  useEffect(() => {
    if (!dropdownOpen) return;
    let active = true;
    const handle = window.setTimeout(async () => {
      setSearching(true);
      try {
        const fetched = await searchRoles(trimmedQuery);
        if (active) setResults(fetched);
      } catch {
        if (active) setResults(initialRoles);
      } finally {
        if (active) setSearching(false);
      }
    }, 200);

    return () => {
      active = false;
      window.clearTimeout(handle);
    };
  }, [trimmedQuery, dropdownOpen, searchRoles, initialRoles]);

  const hasExactMatch = useMemo(
    () =>
      results.some(
        (r) => r.role_name.toLowerCase() === trimmedQuery.toLowerCase()
      ),
    [results, trimmedQuery]
  );

  const filteredCatalogSkills = useMemo(() => {
    const q = skillFilter.trim().toLowerCase();
    const unselected = skills.filter(
      (s) => !selectedSkills.some((sel) => sel.skill_id === s.skill_id)
    );
    if (!q) return unselected.slice(0, 18);
    return unselected
      .filter(
        (s) =>
          s.skill_name.toLowerCase().includes(q) ||
          (s.category ?? '').toLowerCase().includes(q)
      )
      .slice(0, 18);
  }, [skills, selectedSkills, skillFilter]);

  const handleSelectSeededRole = (role: Role) => {
    const resolved: RoleResolveResult = {
      match_type: 'exact',
      confidence: 1.0,
      role: {
        role_id: role.role_id,
        role_name: role.role_name,
        category: role.category,
        is_custom: Boolean(role.is_custom),
        required_skills: role.required_skills,
      },
    };
    setQuery(role.role_name);
    setDropdownOpen(false);
    setPreview(null);
    setSelectedSkills([]);
    setResolveError(null);
    onConfirmRole(resolved);
  };

  const handleStartCustomResolve = async () => {
    if (!trimmedQuery) return;
    setDropdownOpen(false);
    setResolveError(null);
    setResolving(true);
    try {
      const resolved = await resolveRole(trimmedQuery, true);
      setPreview(resolved);
      setSelectedSkills(resolved.role.required_skills);
      setSkillFilter('');
    } catch (err) {
      setResolveError(
        err instanceof Error ? err.message : 'Unable to resolve role.'
      );
    } finally {
      setResolving(false);
    }
  };

  const handleRemovePreviewSkill = (skillId: number) => {
    setSelectedSkills((prev) => prev.filter((s) => s.skill_id !== skillId));
  };

  const handleAddManualSkill = (skill: Skill) => {
    setSelectedSkills((prev) => [
      ...prev,
      {
        skill_id: skill.skill_id,
        skill_name: skill.skill_name,
        required_proficiency: 'Intermediate',
      },
    ]);
  };

  const handleConfirmPreview = () => {
    if (!preview || selectedSkills.length === 0) return;
    const origIds = preview.role.required_skills.map((s) => s.skill_id);
    const nextIds = selectedSkills.map((s) => s.skill_id);
    const changed =
      origIds.length !== nextIds.length ||
      origIds.some((id, idx) => id !== nextIds[idx]);
    onConfirmRole(
      preview,
      preview.role.role_id === null || changed ? nextIds : undefined
    );
    setQuery(preview.role.role_name);
    setPreview(null);
    setSelectedSkills([]);
  };

  const handleCancelPreview = () => {
    setPreview(null);
    setSelectedSkills([]);
    setSkillFilter('');
    setResolveError(null);
  };

  return (
    <div className="relative space-y-3">
      <div>
        <label htmlFor="role-search-input" className="lms-label">
          Target Role (search catalog or enter a custom role)
        </label>
        <div className="relative mt-1.5 flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="role-search-input"
              type="text"
              autoComplete="off"
              disabled={disabled || resolving}
              value={query}
              onFocus={() => setDropdownOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setDropdownOpen(true);
                setPreview(null);
                setResolveError(null);
              }}
              placeholder="Search e.g. Data Analyst, SRE, or Cloud Security Engineer"
              className="lms-input pl-9 pr-9"
            />
            {query.length > 0 && !disabled && !resolving && (
              <button
                type="button"
                aria-label="Clear role search"
                onClick={() => {
                  setQuery('');
                  setPreview(null);
                  setResolveError(null);
                  setDropdownOpen(true);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}

            {dropdownOpen && !disabled && (
              <div className="absolute left-0 right-0 top-full z-20 mt-1.5 max-h-80 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-card-hover animate-fade-in">
                <div className="sticky top-0 flex items-center justify-between border-b border-slate-100 bg-slate-50/95 px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500 backdrop-blur">
                  <span className="flex items-center gap-1.5">
                    {searching && (
                      <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                    )}
                    {searching
                      ? 'Searching...'
                      : trimmedQuery
                        ? `Matching roles (${results.length})`
                        : `Roles (${results.length})`}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDropdownOpen(false)}
                    aria-label="Close role suggestions"
                    className="rounded p-0.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                {trimmedQuery.length >= 2 && !hasExactMatch && (
                  <button
                    type="button"
                    onClick={() => void handleStartCustomResolve()}
                    className="flex w-full items-center justify-between gap-2 border-b border-amber-100 bg-amber-50/80 px-3 py-2.5 text-left text-sm text-amber-900 transition-colors hover:bg-amber-100"
                  >
                    <span className="flex items-center gap-2 truncate">
                      <Sparkles className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                      <span className="truncate">
                        Use custom role:{' '}
                        <span className="font-semibold">
                          &lsquo;{trimmedQuery}&rsquo;
                        </span>
                      </span>
                    </span>
                    <span className="shrink-0 rounded-full bg-amber-200/80 px-2.5 py-0.5 text-[11px] font-semibold">
                      Resolve
                    </span>
                  </button>
                )}

                {results.length === 0 ? (
                  <p className="px-3 py-5 text-center text-xs text-slate-500">
                    No seeded role matches &lsquo;{trimmedQuery}&rsquo;. Use the custom role option above.
                  </p>
                ) : (
                  results.map((role) => {
                    const isSelected = currentRole?.role_id === role.role_id;
                    return (
                      <button
                        key={role.role_id}
                        type="button"
                        onClick={() => handleSelectSeededRole(role)}
                        className="flex w-full flex-col border-b border-slate-100 px-3 py-2.5 text-left transition-colors last:border-b-0 hover:bg-indigo-50/60"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                            {isSelected && (
                              <Check className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
                            )}
                            <span>{role.role_name}</span>
                            {role.is_custom && (
                              <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                                Custom
                              </span>
                            )}
                          </span>
                          {role.category && (
                            <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                              {role.category}
                            </span>
                          )}
                        </div>
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {role.required_skills.map((s) => (
                            <span
                              key={s.skill_id}
                              className="rounded-md bg-slate-100/90 px-1.5 py-0.5 text-[11px] text-slate-600"
                            >
                              {s.skill_name}
                            </span>
                          ))}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {trimmedQuery.length >= 2 && !hasExactMatch && (
            <button
              type="button"
              disabled={disabled || resolving}
              onClick={() => void handleStartCustomResolve()}
              className="lms-btn border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 shrink-0"
            >
              {resolving ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{resolving ? 'Resolving...' : 'Resolve'}</span>
            </button>
          )}
        </div>
      </div>

      {resolveError && (
        <p className="text-xs font-medium text-rose-700" role="alert">
          {resolveError}
        </p>
      )}

      {preview && (
        <div className="rounded-xl border border-indigo-200 bg-gradient-to-br from-indigo-50/60 to-white p-4 shadow-sm animate-slide-up">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-slate-900">
                {preview.role.role_name || trimmedQuery}
              </p>
              <p className="text-xs text-slate-600">
                Review derived required skills before confirming this role.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`lms-badge uppercase ${MATCH_BADGE_STYLES[preview.match_type]}`}
              >
                {preview.match_type}
              </span>
              <span className="lms-badge border-slate-200 bg-white text-slate-700 tabular-nums">
                {Math.round(preview.confidence * 100)}% confidence
              </span>
            </div>
          </div>

          <div className="mt-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Required Skills ({selectedSkills.length})
            </p>
            {selectedSkills.length === 0 ? (
              <p className="mt-1.5 text-xs text-rose-700">
                Select at least 1 skill below to confirm this role.
              </p>
            ) : (
              <div className="mt-2 flex flex-wrap gap-2">
                {selectedSkills.map((skill) => (
                  <span
                    key={skill.skill_id}
                    className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-white px-3 py-1 text-xs font-medium text-indigo-900 shadow-sm"
                  >
                    <span>{skill.skill_name}</span>
                    <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                      {skill.required_proficiency}
                    </span>
                    <button
                      type="button"
                      aria-label={`Remove ${skill.skill_name}`}
                      onClick={() => handleRemovePreviewSkill(skill.skill_id)}
                      className="ml-0.5 rounded-full p-0.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {preview.match_type === 'unknown' && (
            <div className="mt-4 rounded-xl border border-slate-200 bg-white p-3.5">
              <p className="text-xs font-semibold text-slate-700">
                Role not recognized — manually add skills from catalog:
              </p>
              <div className="relative mt-2">
                <Search
                  className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={skillFilter}
                  onChange={(e) => setSkillFilter(e.target.value)}
                  placeholder="Filter skills..."
                  className="lms-input py-1.5 pl-8 text-xs"
                />
              </div>
              <div className="mt-2.5 flex max-h-36 flex-wrap gap-1.5 overflow-y-auto">
                {filteredCatalogSkills.map((skill) => (
                  <button
                    key={skill.skill_id}
                    type="button"
                    onClick={() => handleAddManualSkill(skill)}
                    className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-800"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    <span>{skill.skill_name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={disabled || selectedSkills.length === 0}
              onClick={handleConfirmPreview}
              className="lms-btn-primary py-1.5 text-xs"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Confirm role</span>
            </button>
            <button
              type="button"
              onClick={handleCancelPreview}
              className="lms-btn-secondary py-1.5 text-xs"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
