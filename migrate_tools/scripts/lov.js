
async function getLovList(from, search) {
  const resp = await axios({
    method: "GET",
    baseURL: from === "uat" ? UAT_URL : PROD_URL,
    url: "/hpfm/v1/0/lov-headers",
    headers: {
      Authorization: from === "uat" ? UAT_TOKEN : PROD_TOKEN,
    },
    params: {
      lovCode: search,
    },
  });

  return resp.data;
}

const leftList = document.getElementById("left-list");
const rightList = document.getElementById("right-list");
const leftDataMap = new Map();

document.getElementById("uat-input").addEventListener("blur", (e) => {
  console.log(e.target.value);
  refreshLovUAT(e.target.value);
});

function refreshLovUAT(search) {
  leftList.innerHTML = "";
  getLovList("uat", search)
    .then((data) => {
      for (const item of data.content) {
        li = `<li style="display: flex; align-items: center; justify-content: space-between;">
        <div style='margin-top: 0.5rem'>
          <span>${item.lovCode}</span>
          <p style='margin: 0.25rem;'>${item.lovName}</p>
        </div>
        <button value=${item.lovCode} class='migrate-btn' style='margin-left: 1rem'>迁移</button>
      </li>`;
        leftDataMap.set(item.lovCode, item);
        leftList.innerHTML += li;
      }
    })
    .finally(() => {
      document.querySelectorAll(".migrate-btn").forEach((dom) => {
        dom.addEventListener("click", (e) => {
          if (!confirm(`确定要迁移${e.currentTarget.value}吗？`)) {
            return;
          }

          doMigrate(e.currentTarget.value);
        });
      });
    });
}

function refreshLovPROD(search) {
  rightList.innerHTML = "";
  getLovList("prod", search).then((data) => {
    for (const item of data.content) {
      li = `<li style="display: flex; align-items: center; justify-content: space-between;">
        <div style='margin-top: 0.5rem'>
          <span>${item.lovCode}</span>
          <p style='margin: 0.25rem;'>${item.lovName}</p>
        </div>
      </li>`;

      rightList.innerHTML += li;
    }
  });
}

refreshLovUAT(null);

refreshLovPROD(null);

async function doMigrate(lovCode) {
  const lov = leftDataMap.get(lovCode);

  const resp = await axios({
    method: "GET",
    baseURL: UAT_URL,
    url: `/hpfm/v1/0/lov-headers/${lov.lovId}`,
    params: {
      lovId: lov.lovId,
    },
    headers: {
      Authorization: UAT_TOKEN,
    },
  });

  const respList = await axios({
    method: "GET",
    baseURL: UAT_URL,
    url: `/hpfm/v1/0/lov-headers/${lov.lovId}/values`,
    params: {
      lovId: lov.lovId,
    },
    headers: {
      Authorization: UAT_TOKEN,
    },
  });

  const postResp = await axios({
    method: "POST",
    baseURL: PROD_URL,
    url: "/hpfm/v1/0/lov-headers",
    data: {
      ...resp.data,
      lovId: null,
      _token: null,
      objectVersionNumber: null,
    },
    headers: {
      Authorization: PROD_TOKEN,
    },
  });

  console.log(postResp.data);

  if (!postResp.data.lovId) {
    alert("创建值集头失败" + JSON.stringify(postResp.data));
    return;
  }

  for (const item of respList.data.content) {
    const itemPost = await axios({
      method: "POST",
      baseURL: PROD_URL,
      url: `/hpfm/v1/0/lov-values`,
      data: {
        ...item,
        lovId: postResp.data.lovId,
        lovValueId: null,
        _token: null,
        objectVersionNumber: null,
      },
      headers: {
        Authorization: PROD_TOKEN,
      },
    });

    console.log(itemPost.data);
    if (!itemPost.data.lovValueId) {
      alert("创建值集行失败" + JSON.stringify(itemPost.data));
      return;
    }
  }

  alert("迁移成功");
  refreshLovPROD(null);
}
