import React, { useEffect, useState } from "react";
import api from "../api";

export default function SportFilter({ value, onChange }) {
  const [sports, setSports] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let ok = true;
    (async () => {
      try {
        setLoading(true);
        const { data } = await api.get("/sgo/ui/sports"); // GET /api/sgo/ui/sports
        if (ok) setSports(data?.data || []);
      } catch (e) {
        console.error(e);
      } finally {
        if (ok) setLoading(false);
      }
    })();
    return () => (ok = false);
  }, []);

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <label className="text-sm text-gray-600">Sport:</label>
      <select
        className="border rounded-md px-2 py-1"
        value={value || ""}
        onChange={(e) => onChange(e.target.value || null)}
        disabled={loading}
      >
        <option value="">All</option>
        {sports.map((s) => (
          <option key={s.sportID} value={s.sportID}>
            {s.name || s.sportID}
          </option>
        ))}
      </select>
    </div>
  );
}
