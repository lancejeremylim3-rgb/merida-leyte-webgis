const map = L.map("map", {
  center: [10.9165, 124.5360],
  zoom: 13
});

const osmStreets = L.tileLayer(
  "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
  {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  }
);

const esriSatellite = L.tileLayer(
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
  {
    maxZoom: 19,
    attribution: "Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics"
  }
);

osmStreets.addTo(map);

const refName = "Merida Municipal Hall & MDRRMO Command Center";
const refLat = 10.9097;
const refLng = 124.5383;

const commandCenterMarker = L.marker([refLat, refLng]).addTo(map);
commandCenterMarker.bindPopup(`
  <div class="popup-card">
    <h3>${refName}</h3>
    <div class="popup-row"><strong>Role:</strong> Primary MDRRMO Reference Point</div>
    <div class="popup-row"><strong>Coordinates:</strong> ${refLat.toFixed(4)}° N, ${refLng.toFixed(4)}° E</div>
    <div class="popup-row"><strong>Notes:</strong> Municipal emergency operations, dispatch, and coordination center in Brgy. Poblacion.</div>
  </div>
`);

function getFeatureColor(featureType, riskLevel) {
  if (featureType === "Evacuation Center") {
    return "#2563eb";
  }

  switch (riskLevel) {
    case "High":
      return "#dc2626";
    case "Moderate":
      return "#f97316";
    case "Low":
      return "#16a34a";
    default:
      return "#64748b";
  }
}

function getBadgeClass(riskLevel) {
  switch (riskLevel) {
    case "High":
      return "badge-high";
    case "Moderate":
      return "badge-moderate";
    case "Low":
      return "badge-low";
    default:
      return "badge-safe";
  }
}

function handleEachFeature(feature, layer) {
  const props = feature.properties || {};
  const name = props.name || "Unnamed Location";
  const featureType = props.feature_type || "Unspecified Type";
  const riskLevel = props.risk_level || "Safe";
  const notes = props.capacity_or_notes || "No remarks available.";

  let latDisplay = "N/A";
  let lonDisplay = "N/A";

  if (feature.geometry && feature.geometry.type === "Point") {
    const coords = feature.geometry.coordinates;
    lonDisplay = Number(coords[0]).toFixed(4);
    latDisplay = Number(coords[1]).toFixed(4);
  } else if (layer.getBounds) {
    const center = layer.getBounds().getCenter();
    latDisplay = center.lat.toFixed(4);
    lonDisplay = center.lng.toFixed(4);
  }

  const badgeClass = getBadgeClass(riskLevel);
  const coordLabel = feature.geometry.type === "Point" ? "Coordinates" : "Zone Centroid";

  const popupHTML = `
    <div class="popup-card">
      <h3>${name}</h3>
      <div class="popup-row"><strong>Feature Type:</strong> ${featureType}</div>
      <div class="popup-row">
        <strong>Risk Level:</strong>
        <span class="badge ${badgeClass}">${riskLevel}</span>
      </div>
      <div class="popup-row"><strong>${coordLabel}:</strong> ${latDisplay}° N, ${lonDisplay}° E</div>
      <div class="popup-row"><strong>Capacity / Notes:</strong> ${notes}</div>
    </div>
  `;

  layer.bindPopup(popupHTML);
}

const hazardPolygonsGroup = L.layerGroup().addTo(map);
const evacuationPointsGroup = L.layerGroup().addTo(map);

fetch("./data/hazards_merida.geojson")
  .then((response) => {
    if (!response.ok) {
      throw new Error(`HTTP error! Status: ${response.status}`);
    }
    return response.json();
  })
  .then((geojsonData) => {
    L.geoJSON(geojsonData, {
      style: function (feature) {
        const props = feature.properties || {};
        const color = getFeatureColor(props.feature_type, props.risk_level);
        return {
          color: color,
          weight: 2,
          opacity: 1,
          fillColor: color,
          fillOpacity: 0.35
        };
      },
      pointToLayer: function (feature, latlng) {
        const props = feature.properties || {};
        const fillColor = getFeatureColor(props.feature_type, props.risk_level);

        return L.circleMarker(latlng, {
          radius: 9,
          fillColor: fillColor,
          color: "#ffffff",
          weight: 2,
          opacity: 1,
          fillOpacity: 0.95
        });
      },
      onEachFeature: function (feature, layer) {
        handleEachFeature(feature, layer);

        if (feature.properties && feature.properties.feature_type === "Evacuation Center") {
          layer.addTo(evacuationPointsGroup);
        } else {
          layer.addTo(hazardPolygonsGroup);
        }
      }
    });
  })
  .catch((error) => {
    console.error("Error loading Merida GeoJSON dataset:", error);
  });

const baseMaps = {
  "Street Map (OpenStreetMap)": osmStreets,
  "Satellite Imagery (Esri)": esriSatellite
};

const overlayMaps = {
  "MDRRMO Command Center": commandCenterMarker,
  "Flood & Landslide Hazard Zones": hazardPolygonsGroup,
  "Designated Evacuation Centers": evacuationPointsGroup
};

L.control.layers(baseMaps, overlayMaps, { collapsed: false }).addTo(map);
