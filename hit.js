const express = require("express");
const axios = require("axios");

const HOST = "0.0.0.0";
const PORT = process.env.PORT || 8000;
const POLL_INTERVAL = 5000;
const RETRY_DELAY = 5000;
const MAX_HISTORY = 50;

let latest_result_100 = {
  Phien: 0,
  Xuc_xac_1: 0,
  Xuc_xac_2: 0,
  Xuc_xac_3: 0,
  Tong: 0,
  Ket_qua: "Chưa có",
  id: "djtuancon",
};

let latest_result_101 = {
  Phien: 0,
  Xuc_xac_1: 0,
  Xuc_xac_2: 0,
  Xuc_xac_3: 0,
  Tong: 0,
  Ket_qua: "Chưa có",
  id: "tiendataox",
};

let history_100 = [];
let history_101 = [];

let last_sid_100 = null;
let last_sid_101 = null;
let sid_for_tx = null;

function getTaiXiu(d1, d2, d3) {
  const total = d1 + d2 + d3;
  return total <= 10 ? "Xỉu" : "Tài";
}

function updateResult(store, history, result) {
  Object.assign(store, result);
  history.unshift({ ...result });
  if (history.length > MAX_HISTORY) {
    history.pop();
  }
}

async function pollApi(gid, is_md5) {
  const url = `https://jakpotgwab.geightdors.net/glms/v1/notify/taixiu?platform_id=g8&gid=${gid}`;

  while (true) {
    try {
      const response = await axios.get(url, {
        headers: { "User-Agent": "Node-Proxy/1.0" },
        timeout: 10000,
      });

      const data = response.data;

      if (data.status === "OK" && Array.isArray(data.data)) {
        for (const game of data.data) {
          const cmd = game.cmd;

          if (!is_md5 && cmd === 1008) {
            sid_for_tx = game.sid;
          }
        }

        for (const game of data.data) {
          const cmd = game.cmd;

          if (is_md5 && cmd === 2006) {
            const sid = game.sid;
            const { d1, d2, d3 } = game;

            if (sid && sid !== last_sid_101 && d1 && d2 && d3) {
              last_sid_101 = sid;

              const total = d1 + d2 + d3;
              const ket_qua = getTaiXiu(d1, d2, d3);

              const result = {
                Phien: sid,
                Xuc_xac_1: d1,
                Xuc_xac_2: d2,
                Xuc_xac_3: d3,
                Tong: total,
                Ket_qua: ket_qua,
                id: "djtuancon",
              };

              updateResult(latest_result_101, history_101, result);
              console.log(`[MD5] Phiên ${sid} - Tổng: ${total}, Kết quả: ${ket_qua}`);
            }
          } else if (!is_md5 && cmd === 1003) {
            const { d1, d2, d3 } = game;
            const sid = sid_for_tx;

            if (sid && sid !== last_sid_100 && d1 && d2 && d3) {
              last_sid_100 = sid;

              const total = d1 + d2 + d3;
              const ket_qua = getTaiXiu(d1, d2, d3);

              const result = {
                Phien: sid,
                Xuc_xac_1: d1,
                Xuc_xac_2: d2,
                Xuc_xac_3: d3,
                Tong: total,
                Ket_qua: ket_qua,
                id: "@tiendataox",
              };

              updateResult(latest_result_100, history_100, result);
              console.log(`[TX] Phiên ${sid} - Tổng: ${total}, Kết quả: ${ket_qua}`);

              sid_for_tx = null;
            }
          }
        }
      }
    } catch (err) {
      console.error(`Lỗi khi lấy dữ liệu API ${gid}:`, err.message);
      await new Promise((r) => setTimeout(r, RETRY_DELAY));
    }

    await new Promise((r) => setTimeout(r, POLL_INTERVAL));
  }
}

const app = express();

app.get("/api/taixiu", (req, res) => {
  res.json(latest_result_100);
});

app.get("/api/taixiumd5", (req, res) => {
  res.json(latest_result_101);
});

app.get("/api/history", (req, res) => {
  res.json({
    taixiu: history_100,
    taixiumd5: history_101,
  });
});

app.get("/", (req, res) => {
  res.send(
    "API Server for TaiXiu is running. Endpoints: /api/taixiu, /api/taixiumd5, /api/history"
  );
});

console.log("Khởi động hệ thống API Tài Xỉu...");
pollApi("vgmn_100", false);
pollApi("vgmn_101", true);
console.log("Đã bắt đầu polling dữ liệu.");

app.listen(PORT, HOST, () => {
  console.log(`Server running at http://${HOST}:${PORT}`);
});
