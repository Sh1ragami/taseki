import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:web_socket_channel/web_socket_channel.dart';
import 'package:flutter_joystick/flutter_joystick.dart';
import 'package:flutter_mjpeg/flutter_mjpeg.dart';
import 'package:device_preview/device_preview.dart';

void main() {
  runApp(DevicePreview(enabled: true, builder: (context) => const AnimaApp()));
}

class AnimaApp extends StatelessWidget {
  const AnimaApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      locale: DevicePreview.locale(context),
      builder: DevicePreview.appBuilder,
      debugShowCheckedModeBanner: false,
      title: 'Controller',
      theme: ThemeData(
        colorScheme: ColorScheme.fromSeed(seedColor: Colors.teal),
        useMaterial3: true,
      ),
      home: const MainNavigationScreen(),
    );
  }
}

class MainNavigationScreen extends StatefulWidget {
  const MainNavigationScreen({super.key});

  @override
  State<MainNavigationScreen> createState() => _MainNavigationScreenState();
}

class _MainNavigationScreenState extends State<MainNavigationScreen> {
  int _selectedIndex = 0;
  late WebSocketChannel _channel;
  late Stream _broadcastStream;

  @override
  void initState() {
    super.initState();
    // WebSocket接続開始
    _channel = WebSocketChannel.connect(Uri.parse('ws://localhost:9090'));
    _broadcastStream = _channel.stream.asBroadcastStream();
  }

  @override
  void dispose() {
    _channel.sink.close();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(_selectedIndex == 0 ? 'コントローラー' : 'ロボットの状態'),
        backgroundColor: Theme.of(context).colorScheme.inversePrimary,
      ),
      body: IndexedStack(
        index: _selectedIndex,
        children: [_buildControlPage(), _buildStatusPage()],
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _selectedIndex,
        onDestinationSelected: (index) {
          setState(() {
            _selectedIndex = index;
          });
        },
        destinations: const [
          NavigationDestination(icon: Icon(Icons.videogame_asset), label: '操作'),
          NavigationDestination(
            icon: Icon(Icons.analytics_outlined),
            label: 'ステータス',
          ),
        ],
      ),
    );
  }

  // --- 操作ページ ---
  Widget _buildControlPage() {
    return Column(
      children: [
        Expanded(
          flex: 2,
          child: Container(
            margin: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: Colors.black,
              borderRadius: BorderRadius.circular(12),
            ),
            clipBehavior: Clip.antiAlias,
            child: Mjpeg(
              stream: 'http://10.69.196.87:8080/video',
              isLive: true,
            ),
          ),
        ),
        Expanded(
          flex: 1,
          child: Center(
            child: Joystick(
              mode: JoystickMode.all,
              listener: (details) {
                final command = {
                  'linear_x': details.y * -1.0,
                  'angular_z': details.x * -1.0,
                };
                _channel.sink.add(jsonEncode(command));
              },
            ),
          ),
        ),
        const SizedBox(height: 20),
      ],
    );
  }

  // --- ステータスページ ---
  Widget _buildStatusPage() {
    return StreamBuilder(
      stream: _broadcastStream, // ブロードキャスト済みのストリームを使用
      builder: (context, snapshot) {
        if (snapshot.connectionState == ConnectionState.waiting) {
          return const Center(child: Text('サーバー接続待ち...'));
        }
        if (!snapshot.hasData) {
          return const Center(child: Text('データを受信していません'));
        }

        try {
          final data = jsonDecode(snapshot.data.toString());

          return SingleChildScrollView(
            padding: const EdgeInsets.all(20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (data['type'] == 'status') ...[
                  Card(
                    elevation: 4,
                    child: ListTile(
                      leading: const Icon(
                        Icons.battery_5_bar,
                        color: Colors.green,
                      ),
                      title: Text('バッテリー: ${data['battery']}%'),
                      subtitle: LinearProgressIndicator(
                        value: (data['battery'] as num) / 100,
                        backgroundColor: Colors.grey[200],
                      ),
                    ),
                  ),
                  const SizedBox(height: 16),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceAround,
                    children: [
                      _buildInfoTile(
                        '温度',
                        '${data['cpu_temp']}°C',
                        Icons.thermostat,
                      ),
                      _buildInfoTile('状態', data['state'], Icons.info_outline),
                    ],
                  ),
                ],
                const Divider(height: 40),
                const Text(
                  '部屋の見取り図',
                  style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: 10),
                Container(
                  height: 250,
                  width: double.infinity,
                  decoration: BoxDecoration(
                    color: Colors.grey[200],
                    borderRadius: BorderRadius.circular(15),
                    border: Border.all(color: Colors.grey.withOpacity(0.5)),
                  ),
                  child: const Center(
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Icon(Icons.map, size: 60, color: Colors.grey),
                        Text('マップ生成中...', style: TextStyle(color: Colors.grey)),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          );
        } catch (e) {
          return Center(child: Text('データ解析エラー: $e'));
        }
      },
    );
  }

  Widget _buildInfoTile(String label, String value, IconData icon) {
    return Column(
      children: [
        Icon(icon, color: Colors.teal),
        const SizedBox(height: 4),
        Text(label, style: const TextStyle(fontSize: 12, color: Colors.grey)),
        Text(
          value,
          style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
        ),
      ],
    );
  }
}
