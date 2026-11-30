import { PhotoItem, DEFAULT_SHEET_CONFIG, getAutoRotationForPhoto } from './sheetLayout';

export function createInitialDemoPhotos(): PhotoItem[] {
  const specs: Array<{
    num: number;
    title: string;
    width: number;
    height: number;
  }> = [
    { num: 1, title: '0001_XeHoa_TanHon.jpg', width: 1350, height: 871 }, // Wide landscape -> auto crops left/right
    { num: 2, title: '0002_GiaTien_ChuRe.jpg', width: 1200, height: 1750 }, // Portrait -> auto rotates -90 & crops sides
    { num: 3, title: '0003_CongHoa_CoDauChuRe.jpg', width: 1200, height: 1653 }, // Portrait -> auto rotates -90
    { num: 4, title: '0004_SanKhau_ToanCanh.jpg', width: 1200, height: 920 }, // Tall 4:3 landscape -> auto crops top/bottom
    { num: 5, title: '0005_NangLy_GiaDinh.jpg', width: 1320, height: 871 }, // Wide 3:2 landscape -> auto crops left/right
    { num: 6, title: '0006_SanKhau_ChuY.jpg', width: 1200, height: 1720 }, // Portrait -> auto rotates -90
    { num: 7, title: '0007_CatBanh_SanKhau.jpg', width: 1200, height: 910 }, // Tall 4:3 landscape -> auto crops top/bottom
    { num: 8, title: '0008_BanTiec_GiaDinh.jpg', width: 1300, height: 871 }, // Wide landscape -> auto crops left/right
    { num: 9, title: '0009_ChucRuoU_BanBe.jpg', width: 1360, height: 871 }, // Wide landscape -> auto crops left/right
  ];

  return specs.map((item) => {
    const rot = getAutoRotationForPhoto(
      item.width,
      item.height,
      DEFAULT_SHEET_CONFIG.cellWidthPx,
      DEFAULT_SHEET_CONFIG.cellHeightPx,
      true
    );
    return {
      id: `demo-photo-${item.num}`,
      name: item.title,
      url: `/assets/demo/photo_${item.num}.jpg`,
      previewUrl: `/assets/demo/preview_${item.num}.jpg`,
      thumbUrl: `/assets/demo/thumb_${item.num}.jpg`,
      naturalWidth: item.width,
      naturalHeight: item.height,
      zoom: 1,
      panX: 0,
      panY: 0,
      rotationDeg: rot,
      flipX: false,
      isAutoRotated: rot !== 0,
    };
  });
}
