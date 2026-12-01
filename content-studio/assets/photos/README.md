# 사진 라이브러리 V2.5
원본 사진은 포함되어 있지 않습니다. 직접 촬영했거나 블로그 사용 권한을 확인한 사진을 아래 폴더에 저장하고 approved.json에 승인 레코드를 추가하세요. 사진은 실제 사례나 실제 학생/기관 사진으로 소개하지 않습니다. 피해 예방 글에는 얼굴이 없는 책, 일정표, 문서 사진을 권장합니다. 개인정보가 포함된 사진은 넣지 마세요.

예시 (실제 파일과 권한을 확인한 뒤 등록):
```json
[{"category":"books","file":"book-01.jpg","source":"직접 촬영, 2026-12-02","license":"본인 저작물, 상업 블로그 사용 허용","approved":true}]
```

상업 블로그 사용이 가능한 후보 (개별 페이지 및 이용 조건 확인 후 공식 다운로드 버튼 이용):
- https://www.pexels.com/photo/an-open-book-and-a-notebook-lying-next-to-a-laptop-20593094/ (books)
- https://www.pexels.com/photo/a-black-and-white-calendar-with-a-pen-on-top-28353121/ (schedule)
- https://www.pexels.com/photo/a-laptop-beside-a-note-book-and-books-on-the-table-5708862/ (laptop)
- https://www.pexels.com/photo/notebook-and-books-on-wooden-desk-6550408/ (study)
- https://www.pexels.com/photo/laptop-smartphone-and-documents-with-calendars-lying-on-a-desk-7887858/ (schedule)
- https://www.pexels.com/photo/documents-on-clipboards-8970642/ (paperwork)
- https://www.pexels.com/photo/modern-workspace-with-laptop-and-books-on-desk-36123565/ (office)
- https://www.pexels.com/photo/laptop-around-documents-and-books-8036340/ (books)
- https://www.pexels.com/legal-pages/license/
사진 파일 및 approved.json은 private 저장소에만 유지하고 원본을 별도로 배포하지 마세요. 기존 이미지 카드로 대체하는 기능은 유지됩니다.

등록 도우미 (Content Studio 폴더에서 CMD):
```cmd
node scripts/add-photo.js books "C:\Users\YOURNAME\Downloads\book-01.jpg" "https://www.pexels.com/photo/an-open-book-and-a-notebook-lying-next-to-a-laptop-20593094/" "Pexels License"
```
이 명령은 사진을 복사하고 승인 목록을 작성합니다. 위 주소는 예시이므로 실제 다운로드한 사진 출처로 바꾸세요. 승인 여부는 운영자가 확인해야 하며, 권한을 자동으로 확인하지 않습니다. 사진 파일명은 고유하게 유지하세요. 최소 2장, 가능하면 주제별 5장 이상을 등록하세요. GitHub 저장소가 공개라면 사진 원본을 커밋하지 마세요.
