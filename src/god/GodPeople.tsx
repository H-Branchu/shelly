import { useMemo, useState } from "react";
import type { GodUser } from "../api";
import { useLang } from "../auth/i18n";
import { STAT_FIELDS } from "./godConfig";
import { dragUserPayload } from "./GodMap";

type Props = {
  users: GodUser[];
  selected: Set<number>;
  onToggle: (id: number) => void;
  onSelect: (ids: number[]) => void;
};

function show(u: GodUser, key: (typeof STAT_FIELDS)[number]["key"]): string {
  const v = u[key] as number;
  if (key === "water_ml") return `${(v / 1000).toFixed(1)}L`;
  if (key === "sleep_hours") return v.toFixed(1);
  return v.toLocaleString();
}

/** Everyone, with their live stats. Click to select; drag a row onto the map to place them. */
export function GodPeople({ users, selected, onToggle, onSelect }: Props) {
  const { t } = useLang();
  const [query, setQuery] = useState("");

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter(
      (u) => !q || u.display_name.toLowerCase().includes(q) || u.username.toLowerCase().includes(q),
    );
  }, [users, query]);

  const allShown = shown.length > 0 && shown.every((u) => selected.has(u.user_id));

  return (
    <section className="god-pane god-people" aria-label={t("godPeople")}>
      <header className="god-pane-head">
        <h2>
          {t("godPeople")} <span className="god-count">{users.length}</span>
        </h2>
        <input
          type="search"
          className="god-search"
          value={query}
          onChange={(e) => setQuery(e.currentTarget.value)}
          placeholder={t("godSearch")}
          aria-label={t("godSearch")}
        />
      </header>

      {users.length === 0 ? (
        <p className="god-empty">{t("godNoUsers")}</p>
      ) : (
        <div className="god-table-wrap">
          <table className="god-table">
            <thead>
              <tr>
                <th className="god-col-check">
                  <input
                    type="checkbox"
                    checked={allShown}
                    onChange={() => onSelect(allShown ? [] : shown.map((u) => u.user_id))}
                    aria-label={allShown ? t("godSelectNone") : t("godSelectAll")}
                    title={allShown ? t("godSelectNone") : t("godSelectAll")}
                  />
                </th>
                <th>{t("godColUser")}</th>
                {STAT_FIELDS.map((f) => (
                  <th key={f.key} className="god-num-col">
                    {t(f.label)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((u) => {
                const on = selected.has(u.user_id);
                const offMap = u.lat === null || u.lon === null;
                return (
                  <tr
                    key={u.user_id}
                    className={on ? "god-row-on" : undefined}
                    draggable
                    onDragStart={(e) => {
                      const { mime, value } = dragUserPayload(u.user_id);
                      e.dataTransfer.setData(mime, value);
                      e.dataTransfer.effectAllowed = "move";
                    }}
                    onClick={() => onToggle(u.user_id)}
                  >
                    <td className="god-col-check">
                      <input
                        type="checkbox"
                        checked={on}
                        onChange={() => onToggle(u.user_id)}
                        onClick={(e) => e.stopPropagation()}
                        aria-label={u.display_name}
                      />
                    </td>
                    <td className="god-who">
                      <strong>{u.display_name}</strong>
                      {offMap ? (
                        <small className="god-offmap">{t("godNotOnMap")}</small>
                      ) : (
                        <small>@{u.username}</small>
                      )}
                    </td>
                    {STAT_FIELDS.map((f) => (
                      <td
                        key={f.key}
                        className={`god-num-col${f.key in u.pins ? " god-pinned" : ""}`}
                        title={
                          f.key === "alcoholic_drinks"
                            ? `${u.alcohol_units} ${t("godUnits")}`
                            : f.key in u.pins
                              ? t("godPinned")
                              : undefined
                        }
                      >
                        {show(u, f.key)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="god-foot">{t("godPeopleHint")}</p>
    </section>
  );
}
