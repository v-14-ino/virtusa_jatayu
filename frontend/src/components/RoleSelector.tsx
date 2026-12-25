import { useMemo, useState } from 'react';
import type {
  Role,
  RoleMatchType,
  RoleRequiredSkill,
  RoleResolveResult,
  Skill,
} from '../types';

interface RoleSelectorProps {
  roles: Role[];
  skills: Skill[];
  currentRole: Role | null;
  resolveRole: (roleText: string, dryRun?: boolean) => RoleResolveResult;
  onConfirmRole: (
    resolved: RoleResolveResult,
    skillsOverride?: RoleRequiredSkill[]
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
  roles,
  skills,
  currentRole,
  resolveRole,
  onConfirmRole,
  disabled = false,
}: RoleSelectorProps) {
  const [query, setQuery] = useState(currentRole?.role_name ?? '');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [preview, setPreview] = useState<RoleResolveResult | null>(null);
  const [selectedSkills, setSelectedSkills] = useState<RoleRequiredSkill[]>([]);
  const [skillFilter, setSkillFilter] = useState('');

  const trimmedQuery = query.trim();

  const filteredRoles = useMemo(() => {
    const q = trimmedQuery.toLowerCase();
    if (!q) return roles.slice(0, 12);
    return roles
      .filter(
        (r) =>
          r.role_name.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q) ||
          r.aliases.some((a) => a.toLowerCase().includes(q)) ||
          r.required_skills.some((s) => s.skill_name.toLowerCase().includes(q))
      )
      .slice(0, 15);
  }, [roles, trimmedQuery]);

  const hasExactMatch = useMemo(
    () =>
      roles.some(
        (r) => r.role_name.toLowerCase() === trimmedQuery.toLowerCase()
      ),
    [roles, trimmedQuery]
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
          s.category.toLowerCase().includes(q)
      )
      .slice(0, 18);
  }, [skills, selectedSkills, skillFilter]);

  const handleSelectSeededRole = (role: Role) => {
    const resolved: RoleResolveResult = {
      query: role.role_name,
      normalized_query: role.role_name.toLowerCase(),
      match_type: 'exact',
      confidence: 1.0,
      role_id: role.role_id,
      role_name: role.role_name,
      category: role.category,
      is_custom: Boolean(role.is_custom),
      required_skills: role.required_skills,
    };
    setQuery(role.role_name);
    setDropdownOpen(false);
    setPreview(null);
    setSelectedSkills([]);
    onConfirmRole(resolved);
  };

  const handleStartCustomResolve = () => {
    if (!trimmedQuery) return;
    const resolved = resolveRole(trimmedQuery, true);
    setDropdownOpen(false);
    setPreview(resolved);
    setSelectedSkills(resolved.required_skills);
    setSkillFilter('');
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
    const skillsChanged =
      selectedSkills.length !== preview.required_skills.length ||
      selectedSkills.some(
        (s, idx) => s.skill_id !== preview.required_skills[idx]?.skill_id
      );
    onConfirmRole(
      preview,
      preview.role_id === null || skillsChanged ? selectedSkills : undefined
    );
    setQuery(preview.role_name);
    setPreview(null);
    setSelectedSkills([]);
  };

  const handleCancelPreview = () => {
    setPreview(null);
    setSelectedSkills([]);
    setSkillFilter('');
  };

  return (
    <div className="relative space-y-3">
      <div>
        <label
          htmlFor="role-search-input"
          className="block text-xs font-medium text-slate-600"
        >
          Target Role (search {roles.length} roles or enter a custom role)
        </label>
        <div className="relative mt-1 flex gap-2">
          <div className="relative flex-1">
            <input
              id="role-search-input"
              type="text"
              autoComplete="off"
              disabled={disabled}
              value={query}
              onFocus={() => setDropdownOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setDropdownOpen(true);
                setPreview(null);
              }}
              placeholder="Search e.g. Data Analyst, SRE, or type Cloud Security Engineer"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:opacity-50"
            />

            {dropdownOpen && !disabled && (
              <div className="absolute left-0 right-0 top-full z-20 mt-1 max-h-80 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg">
                <div className="flex items-center justify-between border-b border-slate-100 px-3 py-2 text-[11px] font-medium uppercase tracking-wide text-slate-500">
                  <span>
                    {trimmedQuery
                      ? `Matching roles (${filteredRoles.length})`
                      : `Popular roles (${roles.length} total)`}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDropdownOpen(false)}
                    className="text-slate-400 hover:text-slate-700"
                  >
                    Close
                  </button>
                </div>

                {trimmedQuery.length >= 2 && !hasExactMatch && (
                  <button
                    type="button"
                    onClick={handleStartCustomResolve}
                    className="flex w-full items-center justify-between border-b border-amber-100 bg-amber-50/70 px-3 py-2.5 text-left text-sm text-amber-900 transition-colors hover:bg-amber-100"
                  >
                    <span>
                      Use custom role:{' '}
                      <span className="font-semibold">
                        &lsquo;{trimmedQuery}&rsquo;
                      </span>
                    </span>
                    <span className="rounded bg-amber-200/70 px-2 py-0.5 text-[11px] font-semibold">
                      Resolve
                    </span>
                  </button>
                )}

                {filteredRoles.length === 0 ? (
                  <p className="px-3 py-4 text-center text-xs text-slate-500">
                    No seeded role matches &lsquo;{trimmedQuery}&rsquo;. Use the custom role option above.
                  </p>
                ) : (
                  filteredRoles.map((role) => (
                    <button
                      key={role.role_id}
                      type="button"
                      onClick={() => handleSelectSeededRole(role)}
                      className="flex w-full flex-col border-b border-slate-100 px-3 py-2.5 text-left transition-colors last:border-b-0 hover:bg-indigo-50/60"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900">
                          {role.role_name}
                          {role.is_custom && (
                            <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                              Custom
                            </span>
                          )}
                        </span>
                        <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          {role.category}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-xs text-slate-500">
                        {role.required_skills.map((s) => s.skill_name).join(' · ')}
                      </p>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {trimmedQuery.length >= 2 && !hasExactMatch && (
            <button
              type="button"
              disabled={disabled}
              onClick={handleStartCustomResolve}
              className="shrink-0 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-100 disabled:opacity-50"
            >
              Resolve
            </button>
          )}
        </div>
      </div>

      {preview && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-slate-900">
                {preview.role_name || trimmedQuery}
              </p>
              <p className="text-xs text-slate-600">
                Review derived required skills before confirming this role.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold uppercase ${MATCH_BADGE_STYLES[preview.match_type]}`}
              >
                {preview.match_type}
              </span>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-700 tabular-nums border border-slate-200">
                {Math.round(preview.confidence * 100)}% confidence
              </span>
            </div>
          </div>

          <div className="mt-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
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
                    className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-white px-3 py-1 text-xs font-medium text-indigo-900"
                  >
                    <span>{skill.skill_name}</span>
                    <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                      {skill.required_proficiency}
                    </span>
                    <button
                      type="button"
                      aria-label={`Remove ${skill.skill_name}`}
                      onClick={() => handleRemovePreviewSkill(skill.skill_id)}
                      className="ml-0.5 text-slate-400 hover:text-rose-600"
                    >
                      &times;
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {preview.match_type === 'unknown' && (
            <div className="mt-4 rounded-lg border border-slate-200 bg-white p-3">
              <p className="text-xs font-semibold text-slate-700">
                Role not recognized — manually add skills from catalog:
              </p>
              <input
                type="text"
                value={skillFilter}
                onChange={(e) => setSkillFilter(e.target.value)}
                placeholder="Filter skills..."
                className="mt-2 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
              <div className="mt-2 flex max-h-36 flex-wrap gap-1.5 overflow-y-auto">
                {filteredCatalogSkills.map((skill) => (
                  <button
                    key={skill.skill_id}
                    type="button"
                    onClick={() => handleAddManualSkill(skill)}
                    className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-800"
                  >
                    + {skill.skill_name}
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
              className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Confirm role
            </button>
            <button
              type="button"
              onClick={handleCancelPreview}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
