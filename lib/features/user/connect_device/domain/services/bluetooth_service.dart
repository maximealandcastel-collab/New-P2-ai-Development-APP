import 'package:device_info_plus/device_info_plus.dart';
import 'dart:async';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter_blue_plus/flutter_blue_plus.dart';
import 'package:permission_handler/permission_handler.dart';
import 'package:pler_to_pler_app/features/user/connect_device/data/models/device_model.dart';

class BluetoothService {
  BluetoothService._();

  static final BluetoothService instance = BluetoothService._();

  static const Duration _connectTimeout = Duration(seconds: 30);
  final _owned = <String>{};

  Stream<List<BluetoothScanResultModel>> get scanResults =>
      FlutterBluePlus.onScanResults.map(_mapScanResults);

  Future<bool> requestPermissions() async {
    if (kIsWeb) return false;

    if (Platform.isAndroid) {
      final sdk = (await DeviceInfoPlugin().androidInfo).version.sdkInt;
      final permissions = sdk >= 31
          ? [Permission.bluetoothScan, Permission.bluetoothConnect]
          : [Permission.locationWhenInUse];

      final statuses = await permissions.request();
      return statuses.values.every((status) => status.isGranted);
    }

    if (Platform.isIOS) {
      // CoreBluetooth permission is requested via Info.plist on first BLE use.
      return true;
    }

    return true;
  }

  Future<bool> isBluetoothReady() async {
    if (kIsWeb) return false;

    if (await FlutterBluePlus.isSupported == false) {
      return false;
    }

    try {
      final state = await FlutterBluePlus.adapterState.where((s) => s != BluetoothAdapterState.unknown).first
          .timeout(const Duration(seconds: 5));
      return state == BluetoothAdapterState.on;
    } catch (_) {
      return false;
    }
  }

  Future<void> startScan({List<Guid> services = const [], Duration timeout = const Duration(seconds: 15)}) async {
    final granted = await requestPermissions();
    if (!granted) {
      throw Exception(
        'Bluetooth permission is required to scan for devices',
      );
    }

    if (await FlutterBluePlus.isSupported == false) {
      throw Exception('Bluetooth is not supported on this device');
    }

    await _ensureAdapterOn();

    if (FlutterBluePlus.isScanningNow) {
      await stopScan();
    }

    await FlutterBluePlus.startScan(withServices: services, timeout: timeout);
  }

  Future<void> _ensureAdapterOn() async {
    BluetoothAdapterState currentState;
    try {
      currentState = await FlutterBluePlus.adapterState.where((s) => s != BluetoothAdapterState.unknown).first
          .timeout(const Duration(seconds: 5));
    } catch (_) {
      throw Exception('Please turn on Bluetooth and try again');
    }

    if (currentState == BluetoothAdapterState.on) return;

    if (Platform.isAndroid) {
      try {
        await FlutterBluePlus.turnOn();
      } catch (e) {
        if (kDebugMode) debugPrint('Bluetooth turnOn failed: $e');
      }

      try {
        await FlutterBluePlus.adapterState
            .where((state) => state == BluetoothAdapterState.on)
            .first
            .timeout(const Duration(seconds: 12));
      } on TimeoutException {
        throw Exception('Please turn on Bluetooth and try again');
      }
      return;
    }

    if (currentState == BluetoothAdapterState.unauthorized) {
      throw Exception(
        'Bluetooth permission denied. Enable Bluetooth access in Settings.',
      );
    }

    throw Exception('Please turn on Bluetooth and try again');
  }

  Future<void> stopScan() async {
    try {
      if (FlutterBluePlus.isScanningNow) {
        await FlutterBluePlus.stopScan();
      }
    } catch (e) {
      if (kDebugMode) debugPrint('BluetoothService.stopScan: $e');
    }
  }

  Future<void> disconnectAll({String? except}) async {
    for (final id in _owned.toList()) {
      if (id == except) continue;
      try {
        await disconnect(id);
      } catch (_) {
        // Keep ownership for a later cleanup attempt.
      }
    }
  }

  Future<void> connect(String deviceId) async {
    final device = BluetoothDevice.fromId(deviceId);
    if (device.isConnected) return;
    await device.connect(
      license: License.commercial,
      timeout: _connectTimeout,
      autoConnect: false,
    );
    _owned.add(deviceId);
  }

  Future<void> disconnect(String deviceId) async {
    if (!_owned.contains(deviceId)) return;
    final device = BluetoothDevice.fromId(deviceId);
    if (device.isConnected) await device.disconnect();
    _owned.remove(deviceId);
  }

  Future<Map<String, String>> getDeviceInfo(String deviceId) async {
    final device = BluetoothDevice.fromId(deviceId);
    final name = device.platformName.isNotEmpty
        ? device.platformName
        : 'Fitness Device';

    return {
      'name': name,
      'macAddress': device.remoteId.str,
      'serialNumber': device.remoteId.str,
    };
  }

  List<BluetoothScanResultModel> _mapScanResults(List<ScanResult> results) {
    final unique = <String, BluetoothScanResultModel>{};

    for (final result in results) {
      final id = result.device.remoteId.str;
      final name = result.device.platformName.trim().isEmpty
          ? result.advertisementData.advName.trim()
          : result.device.platformName.trim();
      unique[id] = BluetoothScanResultModel(
        id: id,
        name: name.isNotEmpty ? name : 'Unknown Device',
        macAddress: id,
      );
    }

    return unique.values.toList();
  }

  Future<void> dispose() async {
    await stopScan();
    await disconnectAll();
  }
}
