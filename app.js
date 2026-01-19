const API_URL =
  "https://script.google.com/macros/s/AKfycbxJtun7-OyY5Vx8o2_lbANm1ih4UQ3NdJw3ndqu-ip0Y3JMhuOMj-ORiNI08efclTmbQg/exec";

// sheet sesuai tab kamu
const SHEETS = {
  harian: "PERFORMANSI_TEAM_HARIAN",
  mingguan: "PERFORMANSI_TEAM_MINGGUAN",
  bulanan: "PERFORMANSI_TEAM_BULANAN",
};

let activeMode = "harian";
let rawData = [];

function fetchJSONP(sheetName) {
  return new Promise((resolve, reject) => {
    const cbName = "cb_" + Date.now();

    window[cbName] = function (data) {
      resolve(data);
      script.remove();
      delete window[cbName];
    };

    const script = document.createElement("script");
    script.src =
      API_URL +
      "?sheet=" +
      encodeURIComponent(sheetName) +
      "&callback=" +
      cbName;

    script.onerror = () => {
      reject(new Error("Gagal load JSONP dari API"));
      script.remove();
      delete window[cbName];
    };

    document.body.appendChild(script);
  });
}


function setStats(data) {
  const totalOpen = data.reduce((sum, x) => sum + (Number(x["TOTAL OPEN"]) || 0), 0);
  const totalClose = data.reduce((sum, x) => sum + (Number(x["TOTAL CLOSE"]) || 0), 0);

  const rate = totalOpen > 0 ? Math.round((totalClose / totalOpen) * 100) : 0;

  document.getElementById("statOpen").innerText = totalOpen;
  document.getElementById("statClose").innerText = totalClose;
  document.getElementById("statRate").innerText = rate + "%";
}

function fillDropdown(id, values) {
  const el = document.getElementById(id);
  el.innerHTML = `<option value="">Semua</option>`;
  values.forEach((v) => {
    const opt = document.createElement("option");
    opt.value = v;
    opt.textContent = v;
    el.appendChild(opt);
  });
}

function renderTable(data) {
  const tbody = document.getElementById("tbody");
  tbody.innerHTML = "";

  data.forEach((row) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${row["STO"] || ""}</td>
      <td>${row["NAMA TEAM"] || ""}</td>
      <td>${row["TOTAL OPEN"] || 0}</td>
      <td>${row["TOTAL CLOSE"] || 0}</td>
      <td>${row["TANGGAL"] || row["WEEK RANGE"] || row["BULAN"] || ""}</td>
    `;
    tbody.appendChild(tr);
  });

  document.getElementById("totalRows").innerText = data.length;
}

function applyFilter() {
  const sto = document.getElementById("filterSto").value;
  const team = document.getElementById("filterTeam").value;
  const q = (document.getElementById("searchBox").value || "").toLowerCase();

  let filtered = rawData;

  if (sto) filtered = filtered.filter((x) => (x["STO"] || "") === sto);
  if (team) filtered = filtered.filter((x) => (x["NAMA TEAM"] || "") === team);

  if (q) {
    filtered = filtered.filter((x) => {
      return (
        String(x["STO"] || "").toLowerCase().includes(q) ||
        String(x["NAMA TEAM"] || "").toLowerCase().includes(q)
      );
    });
  }

  setStats(filtered);
  renderTable(filtered);
}

async function loadMode(mode) {
  activeMode = mode;

  document.getElementById("modeTitle").innerText =
    mode === "harian" ? "Performansi Team - Harian"
    : mode === "mingguan" ? "Performansi Team - Mingguan"
    : "Performansi Team - Bulanan";

  try {
    document.getElementById("lastUpdate").innerText = "Loading...";

    const sheetName = SHEETS[mode];
    const json = await fetchJSONP(sheetName);

    rawData = json.data || [];

    // dropdown STO & TEAM
    const stoList = [...new Set(rawData.map((x) => x["STO"]).filter(Boolean))].sort();
    const teamList = [...new Set(rawData.map((x) => x["NAMA TEAM"]).filter(Boolean))].sort();

    fillDropdown("filterSto", stoList);
    fillDropdown("filterTeam", teamList);

    document.getElementById("lastUpdate").innerText =
      new Date(json.updatedAt || new Date()).toLocaleString();

    applyFilter();
  } catch (err) {
    console.error(err);
    alert("Gagal load data: " + err.message);

    rawData = [];
    document.getElementById("lastUpdate").innerText = "ERROR";
    document.getElementById("totalRows").innerText = "0";
    setStats([]);
    renderTable([]);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  // nav button
  document.getElementById("btnHarian").onclick = () => loadMode("harian");
  document.getElementById("btnMingguan").onclick = () => loadMode("mingguan");
  document.getElementById("btnBulanan").onclick = () => loadMode("bulanan");

  // filter listeners
  document.getElementById("filterSto").addEventListener("change", applyFilter);
  document.getElementById("filterTeam").addEventListener("change", applyFilter);
  document.getElementById("searchBox").addEventListener("input", applyFilter);

  document.getElementById("btnRefresh").onclick = () => loadMode(activeMode);

  loadMode("harian");
});
