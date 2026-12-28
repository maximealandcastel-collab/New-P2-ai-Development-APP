import 'dart:async';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_blue_plus/flutter_blue_plus.dart' hide BluetoothService;
import 'package:health/health.dart';
import 'package:permission_handler/permission_handler.dart';

import '../../data/models/device_model.dart';
import 'package:pler_to_pler_app/services/health_sync_service.dart';
import '../../domain/services/bluetooth_service.dart';
import '../../domain/services/heart_rate.dart';
import '../widgets/watch_surface.dart';

class WearableTools extends StatelessWidget {
  const WearableTools({super.key});

  @override
  Widget build(BuildContext context) => Column(children: [
    watchRow(
      Icons.favorite_outline, 'Live heart rate', 'Bluetooth heart rate sensors',
      tap: () => Navigator.push(context, MaterialPageRoute<void>(
        builder: (_) => const _Monitor(),
      )),
    ),
    if (Platform.isIOS || Platform.isAndroid)
      watchRow(
        Icons.health_and_safety_outlined, 'Fitbit & health apps',
        Platform.isIOS ? 'Read from Apple Health' : 'Read from Health Connect',
        tap: () => Navigator.push(context, MaterialPageRoute<void>(
          builder: (_) => const _Daily(),
        )),
      ),
  ]);
}

class _Daily extends StatefulWidget {
  const _Daily();
  @override
  State<_Daily> createState() => _DailyState();
}

class _DailyState extends State<_Daily> {
  final health = Health();
  final source = Platform.isIOS ? 'Apple Health' : 'Health Connect';
  bool busy = false;
  bool install = false;
  DailyReadings? data;
  String? message;

  Future<void> read() async {
    if (busy) return;
    setState(() {
      busy = true;
      data = null;
      message = null;
      install = false;
    });
    try {
      await health.configure();
      if (Platform.isAndroid) {
        final status = await health.getHealthConnectSdkStatus();
        if (status != HealthConnectSdkStatus.sdkAvailable) {
          install = true;
          message = 'Health Connect is unavailable. Check phone compatibility and updates.';
          return;
        }
        if (!mounted) return;
        await Permission.activityRecognition.request();
      }
      if (!mounted) return;
      await health.requestAuthorization(
        [HealthDataType.STEPS, HealthDataType.HEART_RATE],
        permissions: [HealthDataAccess.READ, HealthDataAccess.READ],
      );
      if (!mounted) return;
      data = await readToday(health);
      if (data?.steps == null && data?.bpm == null) {
        message = 'No readings available today. Sync your device and check sharing in $source.';
      }
    } catch (_) {
      message = 'Could not read activity. Check access in $source and try again.';
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final sample = data;
    final time = sample?.measured?.toLocal();
    return WatchPage(title: 'Fitbit & health apps', child: Column(children: [
      watchHint('Sync your Fitbit in Google Health and enable sharing with $source where supported. Other apps can share here too.'),
      watchHint('Today’s totals may include several sources. This view stays on your phone and updates when you tap Read today.'),
      if (sample?.steps != null)
        watchRow(Icons.directions_walk, '${sample!.steps} steps', 'Today • $source'),
      if (time != null)
        watchRow(Icons.favorite_outline, '${sample!.bpm!.round()} bpm',
          'Last reading • ${TimeOfDay.fromDateTime(time).format(context)}'),
      if (message != null) watchHint(message!),
      if (install)
        watchAction('Get Health Connect', () async {
          try {
            await health.installHealthConnect();
          } catch (_) {
            if (mounted) setState(() => message = 'Open Google Play to update Health Connect.');
          }
        }),
      watchAction('Read today', read, busy: busy),
    ]));
  }
}

class _Monitor extends StatefulWidget {
  const _Monitor();
  @override
  State<_Monitor> createState() => _MonitorState();
}

class _MonitorState extends State<_Monitor> with WidgetsBindingObserver {
  final ble = BluetoothService.instance;
  StreamSubscription<List<BluetoothScanResultModel>>? results;
  StreamSubscription<List<int>>? readings;
  StreamSubscription<BluetoothConnectionState>? connection;
  Timer? timer;
  List<BluetoothScanResultModel> devices = [];
  BluetoothDevice? owned;
  bool busy = false;
  bool scanning = false;
  String status = 'Enable heart rate broadcast on your sensor. Readings stay on this screen.';
  int? bpm;
  int generation = 0;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.paused && (scanning || owned != null)) {
      stop('Paused. Scan again to reconnect.');
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    generation++;
    unawaited(cleanup());
    super.dispose();
  }

  Future<void> cleanup() async {
    timer?.cancel();
    final sensor = owned;
    owned = null;
    final wasScanning = scanning;
    scanning = false;
    final subscriptions = [results, readings, connection];
    results = null;
    readings = null;
    connection = null;
    for (final sub in subscriptions) {
      await sub?.cancel();
    }
    if (wasScanning) await ble.stopScan();
    if (sensor != null) {
      try {
        await sensor.disconnect();
      } catch (_) {
        // The peripheral may already be out of range.
      }
    }
  }

  Future<void> stop(String reason) async {
    final id = ++generation;
    setState(() {
      busy = true;
      bpm = null;
      devices = [];
      status = reason;
    });
    await cleanup();
    if (mounted && generation == id) setState(() => busy = false);
  }

  Future<void> scan() async {
    if (busy || scanning || owned != null) return;
    final id = ++generation;
    setState(() {
      busy = true;
      devices = [];
      status = 'Checking Bluetooth…';
    });
    try {
      await ble.startScan(services: [Guid('180d')]);
      if (!mounted || id != generation) {
        await ble.stopScan();
        return;
      }
      setState(() {
        busy = false;
        scanning = true;
        status = 'Searching for heart rate sensors…';
      });
      results = ble.scanResults.listen((items) {
        if (mounted && id == generation) setState(() => devices = items);
      }, onError: (_) {
        if (mounted && id == generation) stop('Scan interrupted. Please retry.');
      });
      timer = Timer(const Duration(seconds: 15), () {
        if (!mounted || id != generation) return;
        results?.cancel();
        setState(() {
          scanning = false;
          status = devices.isEmpty ? 'No sensors found. Check broadcast mode and retry.' : 'Choose your sensor.';
        });
      });
    } catch (_) {
      if (mounted && id == generation) await stop('Check Bluetooth and nearby device permissions, then retry.');
    }
  }

  Future<void> listenTo(BluetoothScanResultModel item) async {
    if (busy || owned != null) return;
    final id = ++generation;
    setState(() {
      devices = [];
      status = 'Connecting to ${item.name}…';
      busy = true;
    });
    await cleanup();
    if (!mounted || id != generation) return;
    final sensor = BluetoothDevice.fromId(item.id);
    if (sensor.isConnected) {
      await stop('This sensor is already in use. Disconnect it first.');
      return;
    }
    owned = sensor;
    try {
      await sensor.connect(license: License.commercial, timeout: const Duration(seconds: 15));
      if (!mounted || id != generation) {
        await sensor.disconnect();
        return;
      }
      connection = sensor.connectionState.listen((state) {
        if (mounted && id == generation && state == BluetoothConnectionState.disconnected) {
          stop('Sensor disconnected. Scan again to reconnect.');
        }
      });
      final services = await sensor.discoverServices();
      if (!mounted || id != generation) return;
      final measurement = services.firstWhere((s) => s.uuid == Guid('180d'))
          .characteristics.firstWhere((c) => c.uuid == Guid('2a37') && c.properties.notify);
      void expire() {
        timer?.cancel();
        timer = Timer(const Duration(seconds: 10), () {
          if (!mounted || id != generation) return;
          setState(() {
            bpm = null;
            status = 'No current reading. Check sensor contact and broadcast mode.';
          });
        });
      }
      status = 'Waiting for a reading…';
      readings = measurement.onValueReceived.listen((packet) {
        if (!mounted || id != generation) return;
        final value = decodeHeartRate(packet);
        setState(() {
          bpm = value;
          status = value == null ? 'Check sensor contact.' : item.name;
        });
        expire();
      }, onError: (_) {
        if (mounted && id == generation) stop('Reading interrupted. Please reconnect.');
      });
      final enabled = await measurement.setNotifyValue(true);
      if (!mounted || id != generation) return;
      if (!enabled) throw StateError('Notifications unavailable');
      expire();
      setState(() => busy = false);
    } catch (_) {
      if (mounted && id == generation) await stop('Could not receive heart rate. Check sensor compatibility and retry.');
    }
  }

  @override
  Widget build(BuildContext context) => WatchPage(
    title: 'Live heart rate',
    child: Column(children: [
      watchRow(Icons.favorite_outline, bpm == null ? 'No live reading' : '$bpm bpm', status),
      for (final device in devices)
        watchRow(Icons.bluetooth, device.name, device.id, tap: () => listenTo(device)),
      if (scanning || owned != null)
        watchAction(scanning ? 'Stop scan' : 'Disconnect', () => stop('Stopped. Scan to start again.'))
      else
        watchAction('Scan for sensors', scan, busy: busy),
    ]),
  );
}
