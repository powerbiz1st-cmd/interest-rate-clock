"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";

const NOTIFY_STORAGE_KEY = "rate-clock:notify-on-refresh";

export default function SettingsPage() {
  const [notifyEnabled, setNotifyEnabled] = useState(false);

  useEffect(() => {
    setNotifyEnabled(localStorage.getItem(NOTIFY_STORAGE_KEY) === "true");
  }, []);

  const toggleNotify = () => {
    const next = !notifyEnabled;
    setNotifyEnabled(next);
    localStorage.setItem(NOTIFY_STORAGE_KEY, String(next));
  };

  return (
    <>
      <header className="page-h">
        <div>
          <h1>설정 / 정보</h1>
          <p>데이터 출처와 알림 설정</p>
        </div>
      </header>

      <div className="dash">
        <section className="panel span-6">
          <div className="panel-h">
            <h2>
              <Icon name="bell" /> 갱신 알림
            </h2>
            <button type="button" role="switch" aria-checked={notifyEnabled} aria-label="갱신 알림" onClick={toggleNotify} className="switch">
              <i />
            </button>
          </div>
          <p className="muted">
            금리 값이 바뀌면 알려드려요. 예: &ldquo;금리 갱신: 4.00% → 3.75%, 하락 흐름&rdquo;
          </p>
        </section>

        <section className="panel span-6">
          <div className="panel-h">
            <h2>
              <Icon name="pulse" /> 갱신 주기
            </h2>
            <span className="pill acc">매일 1회</span>
          </div>
          <p className="muted">매일 1회 FRED 데이터를 확인해 값이 바뀐 경우 갱신됩니다.</p>
        </section>

        <section className="panel span-6">
          <div className="panel-h">
            <h2>
              <Icon name="db" /> 데이터 출처
            </h2>
          </div>
          <dl className="rows" style={{ margin: 0 }}>
            <div>
              <dt>연방기금 실효금리 · 목표 레인지 · 근원 CPI</dt>
              <dd>FRED (세인트루이스 연은)</dd>
            </div>
            <div>
              <dt>경기침체 구간</dt>
              <dd>NBER (전미경제연구소)</dd>
            </div>
          </dl>
        </section>

        <section className="panel span-6">
          <div className="panel-h">
            <h2>
              <Icon name="info" /> 서비스 소개
            </h2>
          </div>
          <p className="muted" style={{ lineHeight: 1.7 }}>
            금리시계는 코스톨라니의 달걀이론을 기반으로, 미국 연준 정책금리의 수준과 변화
            방향/속도를 하나의 시각적 지표로 보여줍니다. 국면을 딱 잘라 확정 판정하지 않고,
            낮음↔높음·하락 중↔상승 중이라는 연속적인 두 축 위의 위치와 궤적으로 표현합니다.
          </p>
        </section>
      </div>
    </>
  );
}
