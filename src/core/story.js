/**
 * What happened on Kepler-9, told in pieces: a radio exchange before each mission and one line
 * found when it is cleared. Keyed by mission id. Pure data.
 */

export const SPEAKERS = {
  lan: "Chỉ huy Lan",
  vu: "Băng ghi âm · TS. Vũ",
  you: "Trung sĩ",
  log: "Nhật ký trạm",
};

export const STORY = {
  cargo: {
    radio: [
      ["lan", "Kepler-9 im lặng mười một ngày. Bốn mươi hai người trên đó. Đưa họ về, Trung sĩ."],
      ["you", "Cửa khoang hàng mở sẵn. Sàn dính nhớt. Không có ai ra đón."],
    ],
    after: "Nhật ký trạm, ngày 1: Mũi khoan chạm một khoang rỗng ở độ sâu 900 mét. Trong đó có một quả trứng.",
  },
  lab: {
    radio: [
      ["vu", "Ngày 3. Phôi trong trứng vẫn sống. Nó phản ứng khi tôi nói chuyện. Tôi đã cho nó ăn."],
      ["lan", "Vũ là trưởng phòng sinh học. Tìm cho ra phòng của ông ta."],
    ],
    after: "Trên bảng trắng trong phòng lab, nét chữ run: NÓ KHÔNG ĂN THỊT. NÓ GIỮ LẠI.",
  },
  medbay: {
    radio: [
      ["vu", "Ngày 6. Đội y tế bị cắn. Họ không chết. Họ... đi về phía nhau."],
      ["you", "Tôi nghe tiếng gọi tên trong phòng mổ. Nhiều giọng, cùng một chỗ."],
    ],
    after: "Thẻ tên rơi ra từ những đường chỉ: mười bốn chiếc. Lan lặng im rất lâu trên bộ đàm.",
  },
  reactor: {
    radio: [
      ["lan", "Lò phản ứng đang nóng lên. Ai đó đã tắt hệ làm mát bằng tay."],
      ["vu", "Ngày 8. Chúng thích ấm. Tôi tắt làm mát. Tôi không nhớ mình đã quyết định việc đó."],
    ],
    after: "Sàn lò phản ứng rung theo nhịp. Có thứ rất lớn đang di chuyển ở bên dưới.",
  },
  shaft: {
    radio: [
      ["lan", "Địa chấn kế báo động: nó đến từ giếng khoan. Đừng đứng yên một chỗ."],
      ["vu", "Ngày 9. Quả trứng không nằm một mình trong khoang đá. Chúng tôi đã đánh thức cả khoang."],
    ],
    after: "Đáy giếng còn hàng trăm vỏ trứng vỡ. Và một đường hầm dẫn thẳng lên khu thủy canh.",
  },
  hydro: {
    radio: [
      ["you", "Đèn vườn tắt hết. Cây vẫn lớn, nhưng rễ có mạch đập."],
      ["vu", "Ngày 10. Mẹ nói chúng cần một khu vườn. Ý tôi là... nó nói."],
    ],
    after: "Ăng-ten của trạm tự bật. Tín hiệu đang phát ra ngoài hệ sao.",
  },
  array: {
    radio: [
      ["lan", "Nếu tín hiệu đó tới được hạm đội của chúng, Trái Đất là trạm tiếp theo. Cắt nó đi."],
      ["vu", "Nó nhìn qua mắt tôi. Nó nhìn thấy anh đang đến."],
    ],
    after: "Đài phát tắt. Trong yên lặng, có tiếng tim đập từ lõi trạm, chậm và rất to.",
  },
  hive: {
    radio: [
      ["vu", "Trung sĩ... tôi còn ở trong này. Nữ Hoàng nói bằng giọng tôi. Đừng nghe. Bắn đi."],
      ["lan", "Tàu đón chờ ở khoang thoát hiểm. Kết thúc chuyện này rồi về nhà."],
    ],
    after: "Bản ghi cuối cùng của Vũ: \"Cảm ơn.\" Tàu rời Kepler-9. Phía sau, trạm tối dần, từng tầng một.",
  },
};
