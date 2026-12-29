'use client';

import { BookOpen, Compass, Flame, ShieldAlert, Wind, X } from 'lucide-react';
import React from 'react';

import { GUNNY_BOSS_LIST } from '@/lib/minigame/gunny/maps';

export interface GunnyRulesModalProps {
  open: boolean;
  onClose: () => void;
}

export function GunnyRulesModal({ open, onClose }: GunnyRulesModalProps) {
  if (!open) return null;

  return (
    <div
      className='gn-modal-backdrop'
      role='dialog'
      aria-modal='true'
      aria-label='Luật chơi Gunny II: Huyền Thoại Gà'
      onClick={onClose}
    >
      <div className='gn-modal-card gn-modal-card--wide' onClick={(e) => e.stopPropagation()}>
        <div className='gn-modal-head'>
          <div className='gn-modal-title-wrap'>
            <BookOpen className='h-5 w-5 text-sky-400' />
            <h3>Cẩm Nang Xạ Thủ - Gunny II: Huyền Thoại Gà</h3>
          </div>
          <button
            type='button'
            className='gn-modal-close'
            onClick={onClose}
            aria-label='Đóng'
          >
            <X className='h-5 w-5' />
          </button>
        </div>

        <div className='gn-rules-body'>
          <div className='gn-rules-card'>
            <h4>
              <Compass className='h-4 w-4 text-amber-400' /> Điều Khiển Chuẩn Gunny II
            </h4>
            <ul>
              <li>
                <strong>Di chuyển:</strong> Phím <code>A / D</code> hoặc <code>◄ / ►</code> (tốn 2 Thể Lực mỗi bước; hố sâu quá 7px không leo được, hãy dùng <strong>Máy Bay Giấy [F]</strong> để thoát!).
              </li>
              <li>
                <strong>Chỉnh góc:</strong> Phím <code>W / S</code> hoặc <code>▲ / ▼</code> trong vùng xanh của từng vũ khí.
              </li>
              <li>
                <strong>Tích lực & Bắn:</strong> Giữ <code>Space</code> (hoặc giữ nút <strong>BẮN</strong> trên điện thoại), thả ra đúng mốc lực mong muốn. Vạch vàng ghi nhớ mốc lực lượt trước!
              </li>
              <li>
                <strong>Phím tắt nhanh:</strong> <code>1-8</code> dùng Combo, <code>F/G/H/R/T/X/C/V</code> kỹ năng chiến thuật, <code>B</code> bật <strong>POW</strong>, <code>P</code> bỏ lượt (+40 Nộ).
              </li>
            </ul>
          </div>

          <div className='gn-rules-card'>
            <h4>
              <Wind className='h-4 w-4 text-sky-400' /> Gió, Đào Hố & Combo Kinh Điển
            </h4>
            <ul>
              <li>
                <strong>Gió (-4.0 đến +4.0):</strong> Gió thuận đẩy đạn bay xa hơn, gió ngược kéo đạn ngắn lại. Vũ khí góc cao và <strong>Boomerang</strong> chịu ảnh hưởng gió cực mạnh!
              </li>
              <li>
                <strong>Đào Hố KO (Burying):</strong> Bắn thủng cầu treo mỏng bằng <strong>Lu Gạch</strong> hoặc combo <code>x3 +2</code> làm đối thủ rơi xuống vực thẳm sẽ <strong>HẠ GỤC TỨC THÌ</strong> bất chấp máu & giáp!
              </li>
              <li>
                <strong>Combo Thể Lực (240+):</strong> Kết hợp <code>+2 (110E)</code> + <code>+50% (85E)</code> + <code>+10% (50E)</code> để dồn sát thương, hoặc <code>Xuyên Giáp</code> phá thủ Tank/Boss.
              </li>
            </ul>
          </div>

          <div className='gn-rules-card'>
            <h4>
              <Flame className='h-4 w-4 text-orange-400' /> Nộ Khí POW & Đóng Băng
            </h4>
            <ul>
              <li>
                Bắn trúng, chịu sát thương hoặc Bỏ Lượt (<code>+40 Nộ</code>) để tích đầy <strong>200/200 Nộ</strong> rồi kích hoạt <strong>POW</strong> tung tuyệt chiêu độc quyền của vũ khí!
              </li>
              <li>
                <strong>Đạn Băng [G]:</strong> Đóng băng mục tiêu 2 lượt (mất lượt nhưng miễn sát thương). Bắn trúng mục tiêu bị đóng băng sẽ <strong>Phá Băng</strong> ngay lập tức!
              </li>
            </ul>
          </div>

          <div className='gn-rules-card'>
            <h4>
              <ShieldAlert className='h-4 w-4 text-rose-400' /> Cơ Chế 3 Ải Boss Raid
            </h4>
            <div className='gn-boss-guide-list'>
              {GUNNY_BOSS_LIST.map((boss) => (
                <div key={boss.id} className='gn-boss-guide-item'>
                  <strong>
                    {boss.titleVi}: {boss.nameVi} ({boss.maxHp.toLocaleString('vi-VN')} HP)
                  </strong>
                  {boss.mechanicsSummaryVi.map((line) => (
                    <p key={line}>{line}</p>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className='gn-modal-foot'>
          <span className='gn-modal-note'>
            Mẹo: Kéo trực tiếp trên màn hình đấu trường để quan sát vị trí địch và Boss!
          </span>
          <button type='button' className='gn-btn-primary' onClick={onClose}>
            Đã Hiểu, Vào Trận!
          </button>
        </div>
      </div>
    </div>
  );
}
