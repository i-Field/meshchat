import React, { useState } from 'react';
import {
  Bluetooth,
  Check,
  Copy,
  Download,
  FileCode2,
  Smartphone,
  Workflow,
  X,
} from 'lucide-react';
import { downloadTextFile } from '../utils/singleFileExport';
import type { NativeBridgeRuntime } from '../engine/nativeBleBridge';
import type { DevicePlatform, LanguageCode } from '../types/mesh';

import iosBleManagerRaw from '../../native/ios/BleMeshManager.swift?raw';
import iosViewControllerRaw from '../../native/ios/ViewController.swift?raw';
import iosAppDelegateRaw from '../../native/ios/AppDelegate.swift?raw';
import iosInfoPlistRaw from '../../native/ios/Info.plist?raw';
import iosProjectYmlRaw from '../../native/ios/project.yml?raw';

import androidBleManagerRaw from '../../native/android/app/src/main/java/com/ifield/meshchat/BleMeshManager.kt?raw';
import androidMainActivityRaw from '../../native/android/app/src/main/java/com/ifield/meshchat/MainActivity.kt?raw';
import androidManifestRaw from '../../native/android/app/src/main/AndroidManifest.xml?raw';
import androidAppGradleRaw from '../../native/android/app/build.gradle.kts?raw';
import androidSettingsGradleRaw from '../../native/android/settings.gradle.kts?raw';
import androidGradlePropsRaw from '../../native/android/gradle.properties?raw';

import githubWorkflowRaw from '../../.github/workflows/build-native.yml?raw';

interface NativeBuildModalProps {
  open: boolean;
  onClose: () => void;
  platform: DevicePlatform;
  nativeRuntime: NativeBridgeRuntime;
  lang: LanguageCode;
}

interface RepoFileSpec {
  path: string;
  fileName: string;
  mime: string;
  content: string;
  summary: string;
}

const IOS_FILES: RepoFileSpec[] = [
  {
    path: 'native/ios/BleMeshManager.swift',
    fileName: 'BleMeshManager.swift',
    mime: 'text/plain',
    content: iosBleManagerRaw,
    summary: 'Dual-role CBCentralManager + CBPeripheralManager GATT mesh + 150B chunking',
  },
  {
    path: 'native/ios/ViewController.swift',
    fileName: 'ViewController.swift',
    mime: 'text/plain',
    content: iosViewControllerRaw,
    summary: 'WKWebView + WKScriptMessageHandler bridge (meshBle) + offline HTML loader',
  },
  {
    path: 'native/ios/AppDelegate.swift',
    fileName: 'AppDelegate.swift',
    mime: 'text/plain',
    content: iosAppDelegateRaw,
    summary: 'UIKit application entry point',
  },
  {
    path: 'native/ios/Info.plist',
    fileName: 'Info.plist',
    mime: 'application/xml',
    content: iosInfoPlistRaw,
    summary: 'NSBluetoothAlwaysUsageDescription + UIBackgroundModes bluetooth-central/peripheral',
  },
  {
    path: 'native/ios/project.yml',
    fileName: 'project.yml',
    mime: 'text/yaml',
    content: iosProjectYmlRaw,
    summary: 'XcodeGen specification for unsigned iOS Release build',
  },
];

const ANDROID_FILES: RepoFileSpec[] = [
  {
    path: 'native/android/app/src/main/java/com/ifield/meshchat/BleMeshManager.kt',
    fileName: 'BleMeshManager.kt',
    mime: 'text/plain',
    content: androidBleManagerRaw,
    summary: 'BluetoothLeAdvertiser + BluetoothLeScanner + GattServer + same UUIDs/framing as iOS',
  },
  {
    path: 'native/android/app/src/main/java/com/ifield/meshchat/MainActivity.kt',
    fileName: 'MainActivity.kt',
    mime: 'text/plain',
    content: androidMainActivityRaw,
    summary: 'WebView + WebViewAssetLoader HTTPS offline origin + @JavascriptInterface AndroidMeshBle',
  },
  {
    path: 'native/android/app/src/main/AndroidManifest.xml',
    fileName: 'AndroidManifest.xml',
    mime: 'application/xml',
    content: androidManifestRaw,
    summary: 'Android 12+ BLUETOOTH_SCAN / ADVERTISE / CONNECT permissions',
  },
  {
    path: 'native/android/app/build.gradle.kts',
    fileName: 'build.gradle.kts',
    mime: 'text/plain',
    content: androidAppGradleRaw,
    summary: 'App module Gradle build + androidx.webkit',
  },
  {
    path: 'native/android/settings.gradle.kts',
    fileName: 'settings.gradle.kts',
    mime: 'text/plain',
    content: androidSettingsGradleRaw,
    summary: 'Gradle root settings',
  },
  {
    path: 'native/android/gradle.properties',
    fileName: 'gradle.properties',
    mime: 'text/plain',
    content: androidGradlePropsRaw,
    summary: 'JVM & AndroidX Gradle flags',
  },
];

const CI_FILES: RepoFileSpec[] = [
  {
    path: '.github/workflows/build-native.yml',
    fileName: 'build-native.yml',
    mime: 'text/yaml',
    content: githubWorkflowRaw,
    summary: 'Builds single-file offline web UI + Android APK + unsigned iOS IPA in GitHub Actions',
  },
];

export const NativeBuildModal: React.FC<NativeBuildModalProps> = ({
  open,
  onClose,
  platform,
  nativeRuntime,
  lang,
}) => {
  const [tab, setTab] = useState<'ios' | 'android' | 'ci'>(
    platform === 'android' ? 'android' : 'ios'
  );
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [expandedPath, setExpandedPath] = useState<string | null>(null);

  if (!open) return null;

  const isUk = lang === 'uk';
  const isEn = lang !== 'ru' && lang !== 'uk';

  const title = isEn
    ? 'Phone-to-Phone BLE Shell (No External Board)'
    : isUk
    ? 'Нативний BLE телефон-телефон (без плати)'
    : 'Нативный BLE телефон-телефон (без внешней платы)';

  const subtitle = isEn
    ? 'Dual-role CoreBluetooth (iOS) + Android BLE sharing identical GATT UUIDs (7D2E0001 / 7D2E0002) and offline single-file WebView.'
    : isUk
    ? 'Двосторонній CoreBluetooth (iOS) + Android BLE з однаковими GATT UUID (7D2E0001 / 7D2E0002) та вбудованим офлайн-чатом.'
    : 'Двусторонний CoreBluetooth (iOS) + Android BLE с едиными GATT UUID (7D2E0001 / 7D2E0002) и встроенным офлайн-чатом.';

  const activeFiles = tab === 'ios' ? IOS_FILES : tab === 'android' ? ANDROID_FILES : CI_FILES;

  const copyFile = async (spec: RepoFileSpec) => {
    try {
      await navigator.clipboard.writeText(spec.content);
      setCopiedPath(spec.path);
      setTimeout(() => setCopiedPath(null), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="native-build-title"
    >
      <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-[#111720] border border-cyan-400/25 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#2DD4BF]">
              <Bluetooth className="w-3.5 h-3.5" />
              <span>
                {nativeRuntime === 'ios-native'
                  ? 'RUNTIME: IOS COREBLUETOOTH'
                  : nativeRuntime === 'android-native'
                  ? 'RUNTIME: ANDROID BLE'
                  : 'WEB SHELL -> NATIVE APK / IPA'}
              </span>
            </div>
            <h2 id="native-build-title" className="text-lg font-semibold text-slate-100">
              {title}
            </h2>
            <p className="text-xs text-slate-400 leading-relaxed">{subtitle}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href="/meshchat-project.zip"
              download="meshchat-project.zip"
              className="min-h-[40px] px-3 rounded-lg bg-emerald-500/15 border border-emerald-400/40 hover:border-emerald-400/75 text-xs font-semibold text-emerald-300 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              {isEn ? 'Project .zip' : isUk ? 'Проєкт .zip' : 'Архив .zip'}
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="min-h-[40px] min-w-[40px] rounded-lg bg-[#0B0F14] border border-white/10 text-slate-400 hover:text-slate-100 inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Honest deployment / installation guide */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="bg-[#0B0F14] border border-white/8 rounded-xl p-3.5 space-y-1.5">
            <div className="font-semibold text-emerald-300 flex items-center gap-1.5">
              <Smartphone className="w-3.5 h-3.5" />
              Android (.apk)
            </div>
            <p className="text-slate-400 leading-relaxed">
              {isEn
                ? 'GitHub Actions builds a signed debug .apk automatically. Download meshchat-android-apk from Actions and install directly on Android phones.'
                : isUk
                ? 'GitHub Actions сам збирає готовий .apk без ПК. Завантажте артефакт meshchat-android-apk у вкладці Actions і встановіть на Android.'
                : 'GitHub Actions сам собирает готовый .apk в облаке. Скачайте артефакт meshchat-android-apk во вкладке Actions и ставьте прямо на телефон.'}
            </p>
          </div>
          <div className="bg-[#0B0F14] border border-white/8 rounded-xl p-3.5 space-y-1.5">
            <div className="font-semibold text-sky-300 flex items-center gap-1.5">
              <Smartphone className="w-3.5 h-3.5" />
              iPhone (.ipa)
            </div>
            <p className="text-slate-400 leading-relaxed">
              {isEn
                ? 'GitHub Actions builds meshchat-ios-unsigned.ipa on macOS. Apple requires signing before iOS install: use SideStore / AltStore (free Apple ID) or Xcode / TestFlight.'
                : isUk
                ? 'GitHub Actions збирає meshchat-ios-unsigned.ipa на macOS. iOS вимагає підпис: встановіть через SideStore / AltStore або підпишіть у Xcode / TestFlight.'
                : 'GitHub Actions собирает meshchat-ios-unsigned.ipa на macOS. Для установки на iPhone нужна подпись Apple: через SideStore / AltStore (бесплатный Apple ID) или Xcode / TestFlight.'}
            </p>
          </div>
        </div>

        {/* File Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#0B0F14] rounded-xl border border-white/8">
          <button
            type="button"
            onClick={() => setTab('ios')}
            className={`px-3 py-2 min-h-[38px] rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
              tab === 'ios' ? 'bg-[#171F2B] text-[#2DD4BF]' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileCode2 className="w-3.5 h-3.5" />
            iOS Swift ({IOS_FILES.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('android')}
            className={`px-3 py-2 min-h-[38px] rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
              tab === 'android'
                ? 'bg-[#171F2B] text-[#2DD4BF]'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileCode2 className="w-3.5 h-3.5" />
            Android Kotlin ({ANDROID_FILES.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('ci')}
            className={`px-3 py-2 min-h-[38px] rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
              tab === 'ci' ? 'bg-[#171F2B] text-[#2DD4BF]' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Workflow className="w-3.5 h-3.5" />
            GitHub Actions ({CI_FILES.length})
          </button>
        </div>

        {/* File list */}
        <div className="space-y-2.5">
          {activeFiles.map((spec) => {
            const isExpanded = expandedPath === spec.path;
            const isCopied = copiedPath === spec.path;
            return (
              <div
                key={spec.path}
                className="bg-[#0B0F14] border border-white/10 rounded-xl overflow-hidden"
              >
                <div className="p-3.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-mono text-slate-100 break-all">{spec.path}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{spec.summary}</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setExpandedPath(isExpanded ? null : spec.path)}
                      className="h-9 px-2.5 rounded-lg bg-[#171F2B] border border-white/10 text-[11px] text-slate-300 hover:text-white cursor-pointer"
                    >
                      {isExpanded ? (isEn ? 'Hide' : 'Скрыть') : isEn ? 'View' : 'Код'}
                    </button>
                    <button
                      type="button"
                      onClick={() => copyFile(spec)}
                      className="h-9 px-2.5 rounded-lg bg-[#171F2B] border border-white/10 text-[11px] text-slate-200 hover:border-[#2DD4BF]/50 inline-flex items-center gap-1 cursor-pointer"
                    >
                      {isCopied ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {isCopied ? 'OK' : isEn ? 'Copy' : 'Коп.'}
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadTextFile(spec.fileName, spec.content, spec.mime)}
                      className="h-9 px-2.5 rounded-lg bg-[#2DD4BF]/15 border border-[#2DD4BF]/35 text-[11px] text-[#2DD4BF] hover:bg-[#2DD4BF]/25 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      {spec.fileName}
                    </button>
                  </div>
                </div>
                {isExpanded && (
                  <pre className="p-3.5 border-t border-white/8 text-[11px] font-mono text-slate-300 overflow-x-auto max-h-72 leading-relaxed">
                    {spec.content}
                  </pre>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
