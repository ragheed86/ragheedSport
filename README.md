# حبل ١٢٠

تطبيق آيفون لرحلة 120 يوم. كل البيانات والصور بتضل على الجهاز.

## التشغيل على الآيفون

بدك ماك عليه النسخ التالية أو أحدث:

- Xcode 27
- Node 24

من مجلد المشروع:

```bash
npm install
npm run ios
```

بيفتح المشروع. اختار حسابك من قسم التوقيع، ووصّل الآيفون، واضغط زر التشغيل.

## نسخة الويب

الملفات الجاهزة بمجلد

`docs`

ولتحديثها بعد أي تعديل:

```bash
npm run web
```

## الاختبارات

```bash
npm test
```

## الملفات

```
www/js/pose.js      قواعد تصحيح الحركة والعد
www/js/plan.js      برنامج الـ120 يوم وشجرة المهارات
www/js/library.js   التمارين المسحوبة
www/js/health.js    صحة آبل والتنبيهات
www/js/camera.js    الكاميرا والمونتاج
tools/extract.py    إعادة سحب التمارين
```

## المصادر

Exercise data by [MoveKit](https://movekit.com), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Arabic names of two exercises were changed.

Pose detection by MediaPipe (Apache 2.0). Fonts: Lalezar and Readex Pro (SIL OFL).
