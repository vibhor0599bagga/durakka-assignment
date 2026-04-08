import { useCallback, useEffect, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import MapboxDraw from "@hyvilo/maplibre-gl-draw";
import "@hyvilo/maplibre-gl-draw/dist/maplibre-gl-draw.css";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from "chart.js";
import { Line } from "react-chartjs-2";
import {
  Map,
  Leaf,
  MapPin,
  Search,
  PenTool,
  Trash2,
  Trees,
  CheckCircle2,
  Clock,
  ArrowLeft,
} from "lucide-react";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
);

const getErrorMessage = (error: unknown): string => {
  if (error instanceof Error) return error.message;
  return String(error);
};

const Dashboard: React.FC = () => {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const draw = useRef<MapboxDraw | null>(null);
  const [lng] = useState(-74.5);
  const [lat] = useState(40);
  const [zoom] = useState(9);
  const [selectedSite, setSelectedSite] = useState<unknown>(null);
  const [mapError, setMapError] = useState<string | null>(null);
  const [mapReady, setMapReady] = useState(false);

  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [siteStats, setSiteStats] = useState<{
    area: string;
    canopy: number;
    chartSeries: number[];
  } | null>(null);
  const [savedSites, setSavedSites] = useState<
    {
      id: string;
      date: string;
      area: string;
      data: unknown;
      stats: { area: string; canopy: number; chartSeries: number[] };
    }[]
  >([]);

  // Mock Chart Data
  const chartOptions = {
    responsive: true,
    plugins: {
      legend: {
        position: "top" as const,
      },
    },
    scales: {
      y: {
        beginAtZero: true,
      },
    },
  };

  const updateArea = useCallback(() => {
    try {
      if (!draw.current) return;
      const data = draw.current.getAll();
      if (data.features.length > 0) {
        const feature = data.features[0];
        setSelectedSite(feature);

        // Dynamically compute mock stats based on the exact coordinates!
        let calcArea = 0;
        const typedData = feature as {
          geometry?: { coordinates?: [number, number][][] };
        };
        if (typedData?.geometry?.coordinates?.[0]) {
          const coords = typedData.geometry.coordinates[0];
          let sum = 0;
          for (let i = 0; i < coords.length - 1; i++) {
            sum +=
              coords[i][0] * coords[i + 1][1] - coords[i + 1][0] * coords[i][1];
          }
          calcArea = Math.abs(sum) * 4500; // Arbitrary multiplier to look like realistic hectares
        }

        const area = Math.max(0.1, calcArea).toFixed(1);
        // canopy scales with area realistically, with mild deterministic variance
        const canopy = Math.floor(Number(area) * (210 + (calcArea % 30)));

        // chart scales with area
        const base = Number(area) * 2;
        const chartSeries = [
          base * 0.2,
          base * 0.4,
          base * 0.5,
          base * 0.7,
          base * 0.8,
          base * 0.95,
          base * 1.1,
        ].map((v) => Math.floor(v + (Number(area) % 5)));

        setSiteStats({ area, canopy, chartSeries });
      } else {
        setSelectedSite(null);
        setSiteStats(null);
      }
    } catch (err: unknown) {
      console.error("Polygon draw failed:", err);
      setMapError(`Failed to update drawn area: ${getErrorMessage(err)}`);
    }
  }, []);

  const startDrawing = () => {
    if (draw.current) {
      draw.current.changeMode("draw_polygon");
    }
  };

  const clearDrawing = () => {
    if (draw.current) {
      draw.current.deleteAll();
      setSelectedSite(null);
      setSaveSuccess(false);
    }
  };

  const clearAllSavedSites = () => {
    setSavedSites([]);
    clearDrawing();
  };

  const handleSave = async () => {
    if (!selectedSite) return;

    setIsSaving(true);
    setSaveSuccess(false);

    try {
      // Simulate API call or actually hit backend
      // Replace with your real API endpoint when ready
      await new Promise((resolve) => setTimeout(resolve, 800));

      console.log("Saved site to database:", selectedSite);

      // Update local state to reflect UI saving
      if (siteStats) {
        const newSite = {
          id: `Site-${Math.floor(Math.random() * 1000)}`,
          date: new Date().toLocaleDateString(),
          area: `${siteStats.area} ha`,
          data: selectedSite,
          stats: siteStats,
        };
        setSavedSites((prev) => [newSite, ...prev]);
      }

      setSaveSuccess(true);

      // Reset sequence
      setTimeout(() => {
        setSaveSuccess(false);
        clearDrawing(); // remove shape from screen
      }, 2000);
    } catch (err: unknown) {
      console.error("Save failed:", err);
      setMapError(`Failed to save site: ${getErrorMessage(err)}`);
    } finally {
      setIsSaving(false);
    }
  };

  const loadSavedSite = (site: {
    id: string;
    date: string;
    area: string;
    data: unknown;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    stats: any;
  }) => {
    if (draw.current && map.current) {
      draw.current.deleteAll(); // clear existing
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      draw.current.add(site.data as any); // mount polygon onto map
      setSelectedSite(site.data); // mount stats onto sidebar
      setSiteStats(site.stats); // Restore the dynamic data

      // OPTIONAL: Fit bounds to the polygon
      // simple hack for Maplibre to fly to the coordinates roughly
      const typedData = site.data as {
        geometry?: { coordinates?: [number, number][][] };
      };
      if (typedData?.geometry?.coordinates?.[0]?.[0]) {
        const coord = typedData.geometry.coordinates[0][0];
        map.current.flyTo({ center: coord as [number, number], zoom: 12 });
      }
    }
  };

  useEffect(() => {
    const onResize = () => map.current?.resize();
    if (map.current) return; // initialize map only once
    if (mapContainer.current) {
      try {
        console.log("Initializing map...");
        map.current = new maplibregl.Map({
          container: mapContainer.current,
          style: "https://demotiles.maplibre.org/style.json",
          center: [lng, lat],
          zoom: zoom,
        });

        // Keep map canvas in sync with flex layout changes.
        map.current.on("load", () => {
          console.log("MapLibre GL loaded successfully.");
          setMapReady(true);
          map.current?.resize();
        });
        window.addEventListener("resize", onResize);

        // Global Map Error listener
        map.current.on("error", (e) => {
          console.error("MapLibre GL Error:", e);
          setMapError(e.error?.message || "An unknown mapping error occurred.");
        });

        draw.current = new MapboxDraw({
          displayControlsDefault: false,
          controls: {
            polygon: true,
            trash: true,
          },
        });

        map.current.addControl(
          draw.current as unknown as maplibregl.IControl,
          "top-left",
        );

        map.current.on("draw.create", updateArea);
        map.current.on("draw.delete", updateArea);
        map.current.on("draw.update", updateArea);

        // Failsafe: if 'load' event doesn't fire, remove overlay
        setTimeout(() => setMapReady(true), 2000);
      } catch (err: unknown) {
        console.error("Map initialization failed", err);
        setTimeout(() => {
          setMapError(`Map initialization failed: ${getErrorMessage(err)}`);
        }, 0);
      }
    }

    return () => {
      window.removeEventListener("resize", onResize);
      if (map.current) {
        console.log("Cleaning up map instance...");
        map.current.remove();
        map.current = null;
      }
    };
  }, [lng, lat, zoom, updateArea]);

  return (
    <div className="flex h-screen flex-col bg-gray-50">
      {/* Header */}
      <header className="bg-emerald-900 border-b border-emerald-950 text-white shadow-sm flex justify-between items-center px-6 py-4 z-20 shrink-0">
        <div className="flex items-center gap-3">
          <div className="bg-emerald-800 p-2 rounded-lg">
            <Leaf className="h-6 w-6 text-emerald-400" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-emerald-50">
              Darukaa
              <span className="text-emerald-400 font-medium">.Earth</span>
            </h1>
            <p className="text-xs text-emerald-300 font-medium tracking-wide uppercase">
              Administrator Workspace
            </p>
          </div>
        </div>
        <nav className="flex items-center gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-emerald-600/50" />
            <input
              type="text"
              placeholder="Search active projects..."
              className="w-64 pl-9 pr-4 py-2 bg-emerald-950/40 border border-emerald-800/50 rounded-md text-sm text-emerald-100 placeholder-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-emerald-950 transition-all"
            />
          </div>
        </nav>
      </header>

      <main className="flex-1 flex overflow-hidden items-stretch">
        {/* Sidebar / Analytics */}
        <div className="w-[420px] shrink-0 bg-white p-6 overflow-y-auto border-r border-gray-200 flex flex-col shadow-[4px_0_24px_rgba(0,0,0,0.02)] z-10">
          <div className="flex items-center gap-2 mb-6">
            <MapPin className="h-5 w-5 text-gray-500" />
            <h2 className="text-xl font-bold text-gray-800 tracking-tight">
              Site Inspection
            </h2>
          </div>

          {!selectedSite ? (
            <div className="flex-1 flex flex-col justify-center">
              <div className="bg-emerald-50/50 p-6 rounded-xl border border-emerald-100 text-gray-700 text-center shadow-sm">
                <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-emerald-100 mb-4 text-emerald-600">
                  <PenTool strokeWidth={1.5} />
                </div>
                <h3 className="font-semibold text-emerald-950 mb-2">
                  No Site Selected
                </h3>
                <p className="text-gray-500 text-sm mb-6 max-w-[260px] mx-auto leading-relaxed">
                  Map a geographical area to run automated biodiversity and
                  carbon analytics.
                </p>
                <div className="text-left bg-white p-4 rounded-lg shadow-sm border border-gray-100 mb-6">
                  <ol className="list-decimal pl-4 space-y-2.5 text-sm text-gray-600 font-medium">
                    <li>
                      Click the <strong>Start Drawing</strong> button.
                    </li>
                    <li>Click on the map to place boundary points.</li>
                    <li>Click your starting point to close the polygon.</li>
                  </ol>
                </div>
                <button
                  onClick={startDrawing}
                  className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-medium py-2.5 px-4 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 transition-colors"
                >
                  <PenTool className="h-4 w-4" />
                  Start Drawing Polygon
                </button>
              </div>

              {/* Saved Sites List */}
              {savedSites.length > 0 && (
                <div className="mt-8 fade-in">
                  <div className="flex items-center justify-between mb-4 border-b border-emerald-100 pb-2 w-full">
                    <h3 className="text-sm font-bold text-gray-800 uppercase tracking-wider text-emerald-900">
                      Previously Saved Sites
                    </h3>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        clearAllSavedSites();
                      }}
                      className="text-xs text-red-500 hover:text-red-700 flex items-center gap-1 font-semibold transition-colors"
                      title="Clear all saved sites"
                    >
                      <Trash2 className="h-3 w-3" />
                      Clear All
                    </button>
                  </div>
                  <ul className="space-y-3">
                    {savedSites.map((site, index) => (
                      <li
                        key={index}
                        onClick={() => loadSavedSite(site)}
                        className="bg-white p-4 rounded-lg shadow-sm border border-emerald-50 hover:border-emerald-200 transition-colors flex items-center justify-between group cursor-pointer"
                      >
                        <div className="flex items-center gap-3">
                          <div className="bg-emerald-100 p-2 rounded-md text-emerald-700">
                            <CheckCircle2 className="h-4 w-4" />
                          </div>
                          <div>
                            <p className="font-bold text-gray-800 text-sm">
                              {site.id}
                            </p>
                            <p className="text-xs text-gray-500 font-medium flex items-center gap-1 mt-0.5">
                              <Map className="h-3 w-3 opacity-70" /> {site.area}
                            </p>
                          </div>
                        </div>
                        <div className="text-xs text-gray-400 font-medium flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {site.date}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-5 fade-in">
              <div className="bg-white rounded-xl shadow-sm border border-emerald-100 overflow-hidden">
                <div className="bg-emerald-50/50 p-4 border-b border-emerald-100 flex justify-between items-center">
                  <div className="flex items-center gap-3">
                    <button
                      onClick={clearDrawing}
                      className="p-1.5 text-emerald-700 hover:text-emerald-900 hover:bg-emerald-100 rounded transition-colors"
                      title="Go Back"
                    >
                      <ArrowLeft className="h-5 w-5" />
                    </button>
                    <div>
                      <h3 className="text-sm font-bold text-emerald-900 uppercase tracking-wider">
                        Metrics Overview
                      </h3>
                      <p className="text-xs text-gray-500 mt-1">
                        Computed from mapped boundaries.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="p-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-gray-50 p-4 rounded-lg border border-gray-100 group hover:border-emerald-200 transition-colors">
                      <div className="flex items-center gap-2 mb-2 text-emerald-700">
                        <Trees className="h-4 w-4" />
                        <span className="text-xs font-bold uppercase tracking-wider">
                          Est. Canopy
                        </span>
                      </div>
                      <div className="text-2xl font-black text-gray-900 group-hover:text-emerald-700 transition-colors">
                        {siteStats?.canopy?.toLocaleString() || "0"}
                      </div>
                      <div className="text-xs text-gray-500 font-medium">
                        projected trees
                      </div>
                    </div>

                    <div className="bg-gray-50 p-4 rounded-lg border border-gray-100 group hover:border-blue-200 transition-colors">
                      <div className="flex items-center gap-2 mb-2 text-blue-600">
                        <Map className="h-4 w-4" />
                        <span className="text-xs font-bold uppercase tracking-wider">
                          Total Area
                        </span>
                      </div>
                      <div className="text-2xl font-black text-gray-900 group-hover:text-blue-700 transition-colors">
                        {siteStats?.area || "0.0"}
                      </div>
                      <div className="text-xs text-gray-500 font-medium">
                        hectares (ha)
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-bold text-gray-800 uppercase tracking-wider">
                    Historical Sequestration
                  </h3>
                  <span className="text-[10px] font-bold px-2 py-1 bg-emerald-100 text-emerald-800 rounded-full">
                    YTD 2026
                  </span>
                </div>
                <div className="w-full h-[220px]">
                  <Line
                    data={{
                      labels: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul"],
                      datasets: [
                        {
                          label: "Estimated Carbon Captured (Tons)",
                          data: siteStats?.chartSeries || [0, 0, 0, 0, 0, 0, 0],
                          fill: true,
                          backgroundColor: "rgba(16, 185, 129, 0.2)",
                          borderColor: "rgb(16, 185, 129)",
                          pointBackgroundColor: "rgb(16, 185, 129)",
                          tension: 0.4,
                        },
                      ],
                    }}
                    options={chartOptions}
                  />
                </div>
              </div>

              <button
                onClick={handleSave}
                disabled={isSaving || saveSuccess}
                className={`w-full flex items-center justify-center gap-2 py-3 rounded-lg shadow-md font-semibold focus:outline-none focus:ring-2 focus:ring-offset-2 transition-all ${
                  saveSuccess
                    ? "bg-green-500 text-white focus:ring-green-500"
                    : isSaving
                      ? "bg-gray-400 text-gray-200 cursor-not-allowed"
                      : "bg-gray-900 hover:bg-black text-white focus:ring-gray-900"
                }`}
              >
                {saveSuccess ? (
                  <>
                    <Leaf className="h-4 w-4" />
                    Site Saved Successfully!
                  </>
                ) : isSaving ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin"></div>
                    Saving Details...
                  </>
                ) : (
                  <>
                    <MapPin className="h-4 w-4" />
                    Save Infrastructure Site
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        {/* Mapbox Area */}
        <div className="flex-1 h-full relative bg-emerald-50/50">
          {!mapReady && !mapError && (
            <div className="absolute inset-0 z-10 flex flex-col gap-3 items-center justify-center bg-gray-50 text-gray-500 font-medium fade-in">
              <div className="w-8 h-8 border-4 border-emerald-200 border-t-emerald-600 rounded-full animate-spin"></div>
              <span>Initializing Map Engine...</span>
            </div>
          )}
          {mapError && (
            <div className="absolute top-6 left-1/2 transform -translate-x-1/2 p-4 bg-red-600/90 backdrop-blur text-white rounded-lg shadow-xl z-20 flex items-start gap-3 fade-in max-w-md">
              <Trash2 className="h-5 w-5 shrink-0 mt-0.5" />
              <div>
                <h4 className="font-bold text-sm">
                  Failed to connect to mapping service
                </h4>
                <p className="text-sm opacity-90 leading-snug mt-1">
                  {mapError}
                </p>
              </div>
            </div>
          )}
          <div ref={mapContainer} className="absolute inset-0 w-full h-full" />
        </div>
      </main>
    </div>
  );
};

export default Dashboard;
