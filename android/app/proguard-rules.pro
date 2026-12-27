# Preserve standard stack traces for diagnostics
-keepattributes SourceFile,LineNumberTable

# PDFBox-Android reflection & font/resource helpers
-keep class com.tom_roush.pdfbox.** { *; }
-dontwarn com.tom_roush.pdfbox.**
-dontwarn org.bouncycastle.**

