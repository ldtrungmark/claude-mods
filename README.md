# claude-mods

Bộ 7 mod Claude Code, dùng trên Claude Desktop (Code tab) và terminal. Mỗi mod nằm trong một thư mục cùng cấp; cả repo là một plugin marketplace tên `claude-mods`.

| Mod | Làm gì | Lệnh |
| --- | --- | --- |
| **cache-warm** | Thẻ phía trên prompt: đếm ngược tới lúc prompt cache nguội, nút **Keep warm** (ping cache) và **Auto warm** (tự ping khi còn 3 phút, tối đa 3 lần tới prompt tiếp theo). | — |
| **brain-dump** | Prompt dài và lan man (≥200 từ tiếng Anh, ≥260 âm tiết tiếng Việt) thì hỏi có muốn viết lại không, hỏi 2–3 câu về chỗ thiếu, rồi điền brief 4 phần vào ô prompt để mình xem và nhấn Enter. Tiếng Việt cho ra **VIỆC CẦN LÀM / VÌ SAO / GIỚI HẠN / XONG KHI**. Bỏ qua prompt có code hoặc log dán vào. | `/shape` bật/tắt |
| **reflect** | Khi mình sửa Claude (tiếng Việt hoặc tiếng Anh), đề nghị lưu lời sửa thành rule: vào `~/.claude/CLAUDE.md` hoặc thành một file trong thư mục rules. | `/reflect` |
| **chat-inventory** | Pane "In this chat": to-do list, connector và số lần gọi, file và skill mà chat đã dùng. | `/inventory` |
| **screen-share** | Che email, số điện thoại, số tiền (và tên khi đi kèm email hoặc From/To) bằng vạch mờ khi quay màn hình. Claude vẫn đọc dữ liệu thật. | `/screen-share [on\|off]` |
| **usage-card** | Thanh mảnh màu phía trên prompt: % context, giới hạn 5h và 7d, kèm đếm ngược tới lúc reset. | — |
| **handoff** | Khi chat tới 400k tokens, đề nghị viết handoff cho cả chat rồi copy hoặc mở chat mới với nó. Lưu ở `~/.claude/handoffs/`. | `/handoff`, `/refresh` |

## Lưu ý

- **Tốn token:** cache-warm chỉ ping khi bấm Keep warm hoặc bật Auto warm (mỗi ping khoảng 10% giá input của cả chat). brain-dump gọi Sonnet khi mình chọn *Viết lại*. reflect tự gọi một model nhỏ khi prompt có từ khoá sửa lỗi (*đừng, sai rồi, thay vì, don't, instead…*). handoff gọi model khi mình bấm Refresh hoặc gõ lệnh.
- **reflect:** muốn đặt sẵn thư mục rules thì chạy `/plugin configure reflect@claude-mods`; để trống thì lần đầu bấm *Lưu vào thư mục* nó sẽ hỏi.
- **handoff:** ngưỡng 400k tính cho cửa sổ 1M. Với model 200k thì dùng `/handoff` bằng tay.
- **screen-share:** che theo regex nên có thể sót, đừng tin tuyệt đối.
- Log: `~/.claude/mods-logs/`. Bật/tắt từng mod trên mọi chat: `~/.claude/mods/switches.json` (`{"brain-dump": false}`).

## Cài đặt

Cần Claude Code bản có hỗ trợ mod (hooks module); đã thử trên 2.1.334. Trong terminal:

```bash
claude plugin marketplace add ldtrungmark/claude-mods
```
```bash
for m in cache-warm usage-card brain-dump reflect chat-inventory screen-share handoff; do claude plugin install $m@claude-mods --scope user; done
```

Chỉ muốn vài mod thì bỏ bớt tên trong vòng `for`. Chat đang mở: gõ `/reload-plugins`.

## Cập nhật

```bash
claude plugin marketplace update claude-mods
```

Rồi `/reload-plugins` trong chat.

## Gỡ

```bash
claude plugin uninstall <mod>@claude-mods
```

## Ghi công

brain-dump, reflect, chat-inventory, screen-share và handoff phát triển từ mod gốc của Ben AI.
