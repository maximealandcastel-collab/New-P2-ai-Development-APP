import { Building2, MapPin, MapPinned, Users } from "lucide-react";
import type { PurchaseLocation } from "../hooks/useAnalytics";

const POINTS: Record<string, [number, number]> = {
  AL:[67,67],AK:[15,87],AZ:[22,62],AR:[54,61],CA:[10,48],CO:[36,48],CT:[89,35],
  DE:[84,48],FL:[76,82],GA:[72,67],HI:[29,88],ID:[25,26],IL:[62,43],IN:[67,44],
  IA:[55,39],KS:[46,51],KY:[69,52],LA:[55,72],ME:[94,17],MD:[82,47],MA:[91,31],
  MI:[69,31],MN:[55,24],MS:[61,67],MO:[56,50],MT:[35,21],NE:[45,42],NV:[17,43],
  NH:[91,25],NJ:[86,41],NM:[33,62],NY:[82,29],NC:[78,57],ND:[46,22],OH:[72,41],
  OK:[47,61],OR:[14,25],PA:[80,39],RI:[92,35],SC:[76,62],SD:[46,32],TN:[67,58],
  TX:[45,72],UT:[27,48],VT:[88,24],VA:[78,51],WA:[16,16],WV:[75,48],WI:[62,31],
  WY:[35,36],DC:[82,48],
};

const NAMES: Record<string, string> = {
  ALABAMA:"AL",ALASKA:"AK",ARIZONA:"AZ",ARKANSAS:"AR",CALIFORNIA:"CA",COLORADO:"CO",
  CONNECTICUT:"CT",DELAWARE:"DE",FLORIDA:"FL",GEORGIA:"GA",HAWAII:"HI",IDAHO:"ID",
  ILLINOIS:"IL",INDIANA:"IN",IOWA:"IA",KANSAS:"KS",KENTUCKY:"KY",LOUISIANA:"LA",
  MAINE:"ME",MARYLAND:"MD",MASSACHUSETTS:"MA",MICHIGAN:"MI",MINNESOTA:"MN",
  MISSISSIPPI:"MS",MISSOURI:"MO",MONTANA:"MT",NEBRASKA:"NE",NEVADA:"NV",
  NEW_HAMPSHIRE:"NH",NEW_JERSEY:"NJ",NEW_MEXICO:"NM",NEW_YORK:"NY",
  NORTH_CAROLINA:"NC",NORTH_DAKOTA:"ND",OHIO:"OH",OKLAHOMA:"OK",OREGON:"OR",
  PENNSYLVANIA:"PA",RHODE_ISLAND:"RI",SOUTH_CAROLINA:"SC",SOUTH_DAKOTA:"SD",
  TENNESSEE:"TN",TEXAS:"TX",UTAH:"UT",VERMONT:"VT",VIRGINIA:"VA",WASHINGTON:"WA",
  WEST_VIRGINIA:"WV",WISCONSIN:"WI",WYOMING:"WY",DISTRICT_OF_COLUMBIA:"DC",
};

function stateCode(value: string | null) {
  const key = String(value || "").trim().toUpperCase().replace(/\s+/g, "_");
  return POINTS[key] ? key : NAMES[key] || "";
}

export function USGrowthMap({
  locations,
  loading,
}: {
  locations: PurchaseLocation[];
  loading: boolean;
}) {
  const plotted = locations
    .map((location) => ({ ...location, code: stateCode(location.state) }))
    .filter((location) => Boolean(POINTS[location.code]));
  const userPurchases = plotted.reduce(
    (total, location) => total + (location.buyer_type === "user" ? Number(location.purchases) : 0),
    0,
  );
  const gymPurchases = plotted.reduce(
    (total, location) => total + (location.buyer_type === "gym" ? Number(location.purchases) : 0),
    0,
  );
  const regions = new Set(plotted.map((location) => location.code)).size;

  return (
    <section className="overflow-hidden rounded-3xl border border-orange-500/20 bg-[#11100f] text-white shadow-xl">
      <div className="flex flex-col gap-3 border-b border-white/10 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-7">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <MapPinned className="h-5 w-5 text-[#ff6b1a]" />
            U.S. Growth & Regional Takeover
          </h2>
          <p className="mt-1 text-xs text-white/50">
            Live user and gym purchasing regions from recorded checkout data
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="flex items-center gap-1.5 rounded-full bg-white/5 px-3 py-1.5">
            <Users className="h-3.5 w-3.5 text-orange-200" /> {userPurchases} users
          </span>
          <span className="flex items-center gap-1.5 rounded-full bg-white/5 px-3 py-1.5">
            <Building2 className="h-3.5 w-3.5 text-[#ff6b1a]" /> {gymPurchases} gyms
          </span>
          <span className="rounded-full bg-white/5 px-3 py-1.5">{regions} regions</span>
        </div>
      </div>

      <div className="grid lg:grid-cols-[1fr_280px]">
        <div className="relative min-h-[350px] overflow-hidden bg-[radial-gradient(circle_at_center,rgba(255,107,26,.11),transparent_60%)] p-5">
          {loading ? (
            <div className="h-[310px] animate-pulse rounded-2xl bg-white/5" />
          ) : (
            <svg viewBox="0 0 100 92" className="h-full min-h-[310px] w-full" role="img" aria-label="Map of United States purchasing regions">
              <path
                d="M7 18 L17 10 L31 14 L42 12 L52 16 L63 15 L70 21 L82 22 L91 30 L87 38 L84 43 L88 51 L81 58 L77 72 L70 76 L64 69 L58 73 L51 68 L44 72 L36 66 L28 67 L21 59 L15 55 L12 45 L8 37 Z"
                fill="#1e1b18"
                stroke="#69594c"
                strokeWidth=".8"
              />
              {Object.entries(POINTS).filter(([code]) => !["AK", "HI"].includes(code)).map(([code, point]) => (
                <circle key={code} cx={point[0]} cy={point[1]} r=".42" fill="#5b5149" />
              ))}
              {plotted.map((location, index) => {
                const [x, y] = POINTS[location.code];
                const count = Math.max(1, Number(location.purchases));
                const gym = location.buyer_type === "gym";
                return (
                  <g key={`${location.code}-${location.city}-${location.buyer_type}-${index}`}>
                    <circle cx={x} cy={y} r={Math.min(5.5, 2.2 + count * .35)} fill={gym ? "#ff6b1a" : "#fed7aa"} opacity=".2" />
                    <circle cx={x} cy={y} r={gym ? 1.8 : 1.3} fill={gym ? "#ff6b1a" : "#fed7aa"} stroke="#11100f" strokeWidth=".5" />
                    <title>{`${location.city ? `${location.city}, ` : ""}${location.code}: ${count} ${gym ? "gym" : "user"} purchase${count === 1 ? "" : "s"}`}</title>
                  </g>
                );
              })}
            </svg>
          )}

          {!loading && plotted.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center p-8 text-center">
              <div className="max-w-sm rounded-2xl border border-white/10 bg-black/65 p-5 backdrop-blur">
                <MapPin className="mx-auto mb-2 h-6 w-6 text-[#ff6b1a]" />
                <p className="font-semibold">No purchase regions recorded yet</p>
                <p className="mt-1 text-xs leading-5 text-white/50">
                  Markers appear automatically when completed checkout data includes a U.S. city or state.
                </p>
              </div>
            </div>
          )}
        </div>

        <aside className="border-t border-white/10 p-5 lg:border-l lg:border-t-0">
          <p className="text-xs font-bold uppercase tracking-[.16em] text-white/40">Strongest regions</p>
          <div className="mt-4 space-y-3">
            {plotted.slice(0, 6).map((location, index) => (
              <div key={`${location.code}-${index}`} className="flex items-center gap-3 rounded-xl bg-white/[.04] p-3">
                <span className={`h-2.5 w-2.5 rounded-full ${location.buyer_type === "gym" ? "bg-[#ff6b1a]" : "bg-orange-200"}`} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{location.city || location.code}</p>
                  <p className="text-[11px] capitalize text-white/40">{location.buyer_type} · {location.code}</p>
                </div>
                <strong className="text-sm">{location.purchases}</strong>
              </div>
            ))}
            {!plotted.length && <p className="py-8 text-center text-xs text-white/35">Waiting for regional purchase data</p>}
          </div>
          <div className="mt-5 flex gap-4 border-t border-white/10 pt-4 text-[11px] text-white/50">
            <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-orange-200" /> Users</span>
            <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#ff6b1a]" /> Gyms</span>
          </div>
        </aside>
      </div>
    </section>
  );
}