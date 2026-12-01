"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { FEED_URL } from "@/lib/client/dataSource";
import { MEETINGS } from "@/lib/rate-clock/meetings";

export default function SettingsPage() {
  const [copied, setCopied] = useState(false);

  const copyFeed = async () => {
    const url = new URL(FEED_URL, window.location.href).toString();
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("이 주소를 복사해 RSS 리더에 추가하세요", url);
    }
  };

  return (
    <>
      <header className="page-h">
        <div>
          <h1>설정 / 정보</h1>
          <p>알림 구독과 데이터 출처</p>
        </div>
      </header>

      <div className="dash">
        <section className="panel span-6">
          <div className="panel-h">
            <h2>
              <Icon name="rss" /> 알림 구독 (RSS)
            </h2>
            <div className="row" style={{ display: "flex", gap: 8 }}>
              <a className="chip" href={FEED_URL} target="_blank" rel="noreferrer">
                피드 열기
              </a>
              <button type="button" className="chip on" onClick={copyFeed}>
                {copied ? "복사했어요" : "주소 복사"}
              </button>
            </div>
          </div>
          <p className="muted">
            연준·한국은행의 금리 결정, 금리시계 구간 변경, 역행 신호가 생기면 RSS 피드에 올라가요. Feedly 같은 RSS 리더나 슬랙·텔레그램의 RSS 연동에 주소를 넣으면
            알림으로 받을 수 있어요. 예: &ldquo;[연준] 기준금리 인상 +0.25%p&rdquo;, &ldquo;[한국 금리시계] F→A 과열 구간 진입&rdquo;
          </p>
        </section>

        <section className="panel span-6">
          <div className="panel-h">
            <h2>
              <Icon name="pulse" /> 갱신 주기
            </h2>
            <span className="pill acc">매일 1회</span>
          </div>
          <p className="muted">
            매일 아침(한국 시간 7시경) FRED와 한국은행 자료를 받아 다시 계산해요. 각 화면의 &ldquo;기준일&rdquo;이 마지막으로 반영된 자료 날짜예요.
          </p>
        </section>

        <section className="panel span-12">
          <div className="panel-h">
            <h2>
              <Icon name="db" /> 데이터 출처
            </h2>
          </div>
          <dl className="rows" style={{ margin: 0 }}>
            <div>
              <dt>미국 정책금리 · 목표 레인지 · 근원 CPI · 침체 구간(NBER)</dt>
              <dd>FRED (세인트루이스 연은)</dd>
            </div>
            <div>
              <dt>1982~2008 연준 목표금리</dt>
              <dd>FRED DFEDTAR</dd>
            </div>
            <div>
              <dt>한국은행 기준금리</dt>
              <dd>한국은행 기준금리 추이 · ECOS</dd>
            </div>
            <div>
              <dt>자산 성과 검증 (나스닥 · 10년 국채 · 케이스-실러 · 3개월 국채)</dt>
              <dd>FRED</dd>
            </div>
            <div>
              <dt>보조 지표 (장단기 금리차 · 실업률 · M2)</dt>
              <dd>FRED</dd>
            </div>
            <div>
              <dt>FOMC · 금통위 일정</dt>
              <dd>
                <a href={MEETINGS.fomc.source} target="_blank" rel="noreferrer">
                  연준
                </a>{" "}
                ·{" "}
                <a href={MEETINGS.bok.source} target="_blank" rel="noreferrer">
                  한국은행
                </a>{" "}
                ({MEETINGS.fomc.retrieved} 확인)
              </dd>
            </div>
          </dl>
        </section>

        <section className="panel span-12">
          <div className="panel-h">
            <h2>
              <Icon name="info" /> 서비스 소개
            </h2>
          </div>
          <p className="muted" style={{ lineHeight: 1.7 }}>
            금리시계는 코스톨라니의 달걀이론을 바탕으로, 미국 연준과 한국은행 정책금리가 경기 사이클의 어디쯤 있는지를 시계판 위의 위치와 궤적으로
            보여줘요. 국면을 딱 잘라 확정 판정하지 않고 &ldquo;가까운 구간&rdquo;을 참고로 안내하며, 투자 권유가 아니에요.
          </p>
        </section>
      </div>
    </>
  );
}
