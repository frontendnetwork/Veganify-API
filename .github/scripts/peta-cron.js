const axios = require("axios");
const qs = require("qs");
const fs = require("node:fs");
const jsdom = require("jsdom");
const { JSDOM } = jsdom;

function extractSecurity(html) {
  const dom = new JSDOM(html);
  const data =
    dom.window.document.getElementById("cfcs-filter-js-extra")?.textContent ??
    "";
  dom.window.close();
  return data.slice(47, 57);
}

function extractCompanies(markup) {
  const dom = new JSDOM(markup);
  const liElements = dom.window.document.getElementsByTagName("li");
  const entries = liElements.length;
  const companies = [];

  for (let i = 0; i < liElements.length; i++) {
    if (liElements[i].textContent !== null) {
      const entry = liElements[i].textContent;
      if (entry.endsWith("FL")) {
        companies.push(entry.slice(0, -2));
      } else if (entry.endsWith("L") || entry.endsWith("F")) {
        companies.push(entry.slice(0, -1));
      } else {
        companies.push(entry);
      }
    }
  }

  dom.window.close();
  return { companies, entries };
}

async function fetchAndSavePETAData() {
  try {
    const html = await axios.get(
      "https://crueltyfree.peta.org/companies-dont-test/"
    );
    const security = extractSecurity(html.data);

    const response = await axios({
      method: "post",
      url: "https://tierversuchsfrei.peta-approved.de/wp-admin/admin-ajax.php",
      data: qs.stringify({
        security,
        action: "dynamic_filtering",
        sort: "companies-dont-test",
        per_page: "all",
      }),
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        accept: "*/*",
      },
    });

    const jsonRes = response.data;
    const ul = jsonRes.html;
    const petali = ul.replace(/[\n|\t]/g, "");

    const { companies, entries } = extractCompanies(petali);

    const output = {
      LAST_UPDATE: `${new Date().toLocaleString()} CET`,
      ENTRIES: `${entries}`,
      PETA_DOES_NOT_TEST: companies,
    };

    fs.writeFileSync(
      "./peta_cruelty_free.json",
      `${JSON.stringify(output, null, 2)}\n`
    );
    console.log("Data fetched and saved successfully!");
  } catch (err) {
    console.error("Error fetching and saving data:", err.message);
  }
}

module.exports = { extractCompanies, extractSecurity };

if (require.main === module) {
  void fetchAndSavePETAData();
}
