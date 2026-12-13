let loadingPromise = null;
let loadedKey = null;

export function loadKakaoSdk(apiKey) {
  const key = String(apiKey || '').trim();
  if (!key) {
    return Promise.reject(new Error('NO_KEY'));
  }

  if (window.kakao && window.kakao.maps && loadedKey === key) {
    return new Promise((resolve) => {
      window.kakao.maps.load(() => resolve(window.kakao));
    });
  }

  if (loadingPromise && loadedKey === key) {
    return loadingPromise;
  }

  loadedKey = key;
  loadingPromise = new Promise((resolve, reject) => {
    const existing = document.getElementById('kakao-maps-sdk');
    if (existing) {
      existing.remove();
    }

    const script = document.createElement('script');
    script.id = 'kakao-maps-sdk';
    script.async = true;
    script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(
      key
    )}&libraries=services&autoload=false`;

    script.onload = () => {
      if (window.kakao && window.kakao.maps) {
        window.kakao.maps.load(() => resolve(window.kakao));
      } else {
        loadingPromise = null;
        reject(new Error('SDK_INIT_FAILED'));
      }
    };

    script.onerror = () => {
      loadingPromise = null;
      reject(new Error('SDK_LOAD_ERROR'));
    };

    document.head.appendChild(script);
  });

  return loadingPromise;
}

export function searchKakaoKeyword(kakao, query, options = {}) {
  return new Promise((resolve) => {
    if (!kakao?.maps?.services || !query.trim()) {
      resolve([]);
      return;
    }
    const { maxPages = 2, ...kakaoOpts } = options;
    const ps = new kakao.maps.services.Places();
    const collected = [];

    ps.keywordSearch(
      query.trim(),
      (data, status, pagination) => {
        if (status === kakao.maps.services.Status.OK && Array.isArray(data)) {
          collected.push(...data);
          if (
            pagination &&
            pagination.hasNextPage &&
            pagination.current < maxPages
          ) {
            pagination.nextPage();
            return;
          }
        }
        resolve(collected);
      },
      { size: 15, ...kakaoOpts }
    );
  });
}

export function searchKakaoCategory(kakao, categoryCode, lat, lng, radius = 2500) {
  return new Promise((resolve) => {
    if (!kakao?.maps?.services || !categoryCode) {
      resolve([]);
      return;
    }
    const ps = new kakao.maps.services.Places();
    ps.categorySearch(
      categoryCode,
      (data, status) => {
        if (status === kakao.maps.services.Status.OK && Array.isArray(data)) {
          resolve(data);
        } else {
          resolve([]);
        }
      },
      {
        location: new kakao.maps.LatLng(lat, lng),
        radius,
        sort: kakao.maps.services.SortBy.DISTANCE,
      }
    );
  });
}
