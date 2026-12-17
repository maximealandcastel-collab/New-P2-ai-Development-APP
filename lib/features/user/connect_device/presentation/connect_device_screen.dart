import 'widgets/watch_surface.dart';
import 'dart:async';
import 'package:flutter/material.dart';
import 'package:pler_to_pler_app/services/health_sync_service.dart';

enum _ScreenState {
  initial,
  permission,
  scanning,
  found,
  connecting,
  connected,
}

class ConnectDeviceScreen extends StatefulWidget {
  const ConnectDeviceScreen({super.key});

  @override
  State<ConnectDeviceScreen> createState() => _ConnectDeviceScreenState();
}

class _ConnectDeviceScreenState extends State<ConnectDeviceScreen> {
  _ScreenState _state = _ScreenState.initial;

  void _onConnectNow() => setState(() => _state = _ScreenState.permission);

  void _onDenyPermission() => setState(() => _state = _ScreenState.initial);

  void _onAllowPermission() async {
    setState(() => _state = _ScreenState.scanning);
    bool granted = false;
    try {
      granted = await HealthSyncService.instance.requestPermissions().timeout(
        const Duration(seconds: 30),
      );
    } on TimeoutException {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Health permission timed out. Please try again.'),
        ),
      );
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'Health permission could not be completed. Please try again.',
          ),
        ),
      );
    }
    if (!mounted) return;
    setState(
      () => _state = granted ? _ScreenState.found : _ScreenState.initial,
    );
    if (!granted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'Health access was denied. You can enable it in Settings.',
          ),
        ),
      );
    }
  }

  void _onConnectDevice() async {
    setState(() => _state = _ScreenState.connecting);
    String? deviceId;
    Map<String, num>? summary;
    try {
      deviceId = await HealthSyncService.instance.pairDevice().timeout(
        const Duration(seconds: 30),
      );
      if (deviceId != null) {
        summary = await HealthSyncService.instance
            .syncMetrics(days: 7)
            .timeout(const Duration(seconds: 45));
      }
    } catch (_) {
      deviceId = null;
    }
    if (!mounted) return;
    if (deviceId == null) {
      setState(() {
        _state = _ScreenState.found;
      });
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'Could not connect. Check your internet and try again.',
          ),
        ),
      );
      return;
    }
    setState(() {
      _state = _ScreenState.connected;
    });
    if (summary != null) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            'Synced: ${summary['steps']} steps, avg HR ${summary['heartRate']}, ${summary['calories']} cal (7 days)',
          ),
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) => WatchPage(
    title: 'Connect Watch',
    child: Column(
      children: [
        if (_state == _ScreenState.initial) ...[
          watchHint('Connect your watch to sync your activity.'),
          watchAction('Connect now', _onConnectNow),
        ] else if (_state == _ScreenState.permission) ...[
          watchRow(
            Icons.favorite_outline,
            'Health access',
            'Allow access to sync steps, heart rate and calories from your device.',
          ),
          watchAction('Allow access', _onAllowPermission),
          watchAction('Not now', _onDenyPermission),
        ] else if (_state == _ScreenState.scanning ||
            _state == _ScreenState.connecting) ...[
          watchHint(
            _state == _ScreenState.scanning
                ? 'Checking health access…'
                : 'Connecting and syncing activity…',
          ),
          watchBar(),
        ] else if (_state == _ScreenState.found)
          watchRow(
            Icons.watch_outlined,
            'Connect watch',
            'Sync the last seven days of activity',
            tap: _onConnectDevice,
          )
        else
          watchRow(
            Icons.check_rounded,
            'Watch connected',
            'Health access enabled',
          ),
      ],
    ),
  );
}
