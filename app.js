const searchForm = document.querySelector("#search-form");
const searchInput = document.querySelector("#search");
const searchStatus = document.querySelector("#search-status");
const searchResults = document.querySelector("#search-results");
const discoveryForm = document.querySelector("#discovery-form");
const privacyDialog = document.querySelector("#privacy-dialog");
const privacyOpen = document.querySelector("#privacy-open");

let records = null;
let personalization = null;

const toolKeywords = {
  "project-risk": ["project risk", "risk management", "risk register", "risk assessment", "risque"],
  quality: ["quality management", "quality assurance", "quality control", "qualit", "iso 9001", "qms"],
  "health-safety": ["safety", "health and safety", "health & safety", "ehs", "hse", "osha", "sant", "securit", "danger", "hazard", "gestion globale", "gestion ehs", "gestion hse"],
  sustainability: ["sustain", "durab", "environmental management", "iso 14001", "esg", "carbon"],
  stakeholder: ["stakeholder", "parties prenantes", "community engagement", "public consultation"],
};

function parseDelimitedText(text, delimiter = ";") {
  const rows = [];
  let row = [];
  let value = "";
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const character = text[i];

    if (character === '"') {
      if (quoted && text[i + 1] === '"') {
        value += '"';
        i += 1;
      } else {
        quoted = !quoted;
      }
    } else if (character === delimiter && !quoted) {
      row.push(value);
      value = "";
    } else if ((character === "\n" || character === "\r") && !quoted) {
      if (character === "\r" && text[i + 1] === "\n") {
        i += 1;
      }
      row.push(value);
      if (row.some((cell) => cell.trim() !== "")) {
        rows.push(row);
      }
      row = [];
      value = "";
    } else {
      value += character;
    }
  }

  row.push(value);
  if (row.some((cell) => cell.trim() !== "")) {
    rows.push(row);
  }

  return rows;
}

async function fetchRecords() {
  if (records) return records;

  const response = await fetch("AI_Project_Risk_and_Safety_Management_Platforms.csv");
  if (!response.ok) {
    throw new Error(`Could not load the platform data (${response.status}).`);
  }

  const text = await response.text();
  const parsed = parseDelimitedText(text);
  const [headers, ...dataRows] = parsed;

  records = dataRows.map((cells) => {
    const record = {};
    headers.forEach((header, index) => {
      record[header.trim()] = (cells[index] || "").trim();
    });
    return record;
  });

  return records;
}

function renderResults(matches) {
  searchResults.replaceChildren();

  for (const row of matches) {
    const card = document.createElement("article");
    card.className = "result-card";

    const name = row["Application / Platform"] || row["Application"] || "Unknown platform";
    const vendor = row["Vendor"];
    const heading = document.createElement("h2");

    const website = row["Website URL"];
    if (website && /^https?:\/\//i.test(website)) {
      const link = document.createElement("a");
      link.href = website;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = name;
      heading.append(link);
    } else {
      heading.textContent = name;
    }

    if (vendor) {
      const byline = document.createElement("p");
      byline.className = "vendor";
      byline.textContent = vendor;
      card.append(heading, byline);
    } else {
      card.append(heading);
    }

    const details = document.createElement("dl");

    for (const [field, value] of Object.entries(row)) {
      if (
        !value
        || field === "Row #"
        || field === "Application / Platform"
        || field === "Application"
        || field === "Vendor"
        || field === "Website URL"
      ) {
        continue;
      }

      const label = document.createElement("dt");
      label.textContent = field;
      const content = document.createElement("dd");
      content.textContent = value;
      details.append(label, content);
    }

    card.append(details);
    searchResults.append(card);
  }
}

function filterRecords(rows, query = "") {
  const normalizedQuery = query.toLocaleLowerCase();
  const normalizedIndustry = personalization?.industry.toLocaleLowerCase();
  const selectedTools = personalization?.tools || [];

  return rows.filter((row) => {
    const searchableText = Object.values(row).join(" ").toLocaleLowerCase();
    const industryText = [
      row["Target Industries"],
      row["AI Risk Approach"],
      row["Category"],
    ].join(" ").toLocaleLowerCase();
    const matchesIndustry = !normalizedIndustry
      || industryText.includes(normalizedIndustry);
    const matchesQuery = !normalizedQuery
      || Object.values(row).some((value) =>
        value !== null && String(value).toLocaleLowerCase().includes(normalizedQuery)
      );
    const matchesTool = selectedTools.length === 0
      || selectedTools.some((tool) =>
        toolKeywords[tool].some((keyword) => searchableText.includes(keyword))
      );

    return matchesIndustry && matchesQuery && matchesTool;
  });
}

async function showFilteredResults() {
  searchResults.replaceChildren();
  searchStatus.textContent = "Loading matching platforms...";

  try {
    const rows = await fetchRecords();
    const matches = filterRecords(rows, searchInput.value.trim());
    renderResults(matches);
    if (matches.length) {
      searchStatus.textContent = `${matches.length} platform${matches.length === 1 ? "" : "s"} shown.`;
    } else {
      searchStatus.textContent = "No matching tools found. Try a different industry or management area.";
    }
  } catch (error) {
    searchStatus.textContent = error instanceof Error
      ? error.message
      : "Could not load the platform data.";
  }
}

discoveryForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const formData = new FormData(discoveryForm);
  personalization = {
    industry: String(formData.get("industry") || ""),
    tools: formData.getAll("tool").map(String),
  };
  showFilteredResults();
});

searchForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  searchResults.replaceChildren();

  const query = searchInput.value.trim();

  searchStatus.textContent = "Searching platforms...";
  try {
    const rows = await fetchRecords();
    const matches = filterRecords(rows, query);

    renderResults(matches);
    searchStatus.textContent = matches.length
      ? `${matches.length} result${matches.length === 1 ? "" : "s"} found.`
      : "No matching records found.";
  } catch (error) {
    searchStatus.textContent = error instanceof Error
      ? error.message
      : "Could not search the platform data.";
  }
});

searchInput.addEventListener("input", async () => {
  if (searchInput.value.trim()) return;

  showFilteredResults();
});

searchForm.addEventListener("reset", async () => {
  searchStatus.textContent = "Loading all platforms...";
  showFilteredResults();
});

privacyOpen.addEventListener("click", () => {
  if (!privacyDialog.open) {
    privacyDialog.showModal();
  }
});

window.addEventListener("DOMContentLoaded", async () => {
  privacyDialog.showModal();
  showFilteredResults();
});
