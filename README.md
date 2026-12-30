# 커넥트 라운지 전시 도서

네이버 커넥트 라운지에 전시된 책과 추천사를 옮겨 적은 페이지입니다.

https://benelog.github.io/connect-lounge/

- `data.mjs`: 책, 추천인, 추천사
- `build.mjs`: `data.mjs`로 아래 페이지를 만드는 스크립트 (`node build.mjs`). `style.css`나 `script.js`만 고쳤을 때도 실행해야 바뀐 파일의 주소가 반영된다
- `index.html`: 모든 표지가 있는 첫 페이지
- `leaders.html`, `webtoon.html`, `rookies.html`, `written.html`: 리더, 웹툰작가, 신입사원, 임직원이 쓴 책 코너
- `script.js`: 코너 페이지의 목차와 책 찾기
- `og/`: 페이지마다 하나씩 있는 메신저와 SNS 미리보기 이미지. 책이 바뀌면 `node build.mjs && node og.mjs && node build.mjs`로 다시 찍는다
- `covers/`: 교보문고에서 가져온 표지 이미지

네이버나 교보문고가 운영하는 페이지가 아닙니다.
