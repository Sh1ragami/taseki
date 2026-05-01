import asyncio
import websockets
import json
import random


async def send_status_loop(websocket):
    dummy_map_data = {
        "type": "map",
        "message": "初期マップデータを読み込みました",
        "grid_size": [10, 10],
        "obstacles": [[2, 3], [5, 5], [7, 1], [8, 2]],
    }
    await websocket.send(json.dumps(dummy_map_data))
    print("マップデータを送信しました。")

    battery = 100.0
    states = ["探索中", "待機中", "充電に向かっています"]

    while True:
        try:
            battery = max(0.0, battery - random.uniform(0.5, 2.0))

            status_data = {
                "type": "status",
                "battery": round(battery, 1),
                "cpu_temp": round(random.uniform(40.0, 55.0), 1),
                "state": random.choice(states),
            }

            await websocket.send(json.dumps(status_data))
            await asyncio.sleep(2)

        except websockets.exceptions.ConnectionClosed:
            break
        except Exception as e:
            print(f"送信エラー: {e}")
            break


async def receive_commands_loop(websocket):
    try:
        async for message in websocket:
            data = json.loads(message)
            linear_x = data.get("linear_x", 0.0)
            angular_z = data.get("angular_z", 0.0)
            print(f"指示受信 -> 前後: {linear_x:5.2f} | 回転: {angular_z:5.2f}")
    except websockets.exceptions.ConnectionClosed:
        pass
    except Exception as e:
        print(f"受信エラー: {e}")


async def handle_connection(websocket):
    print("\nアプリからの接続を確立しました！")

    send_task = asyncio.create_task(send_status_loop(websocket))
    recv_task = asyncio.create_task(receive_commands_loop(websocket))

    await asyncio.gather(send_task, recv_task)

    print("アプリとの接続が切断されました。")


async def main():
    host = "0.0.0.0"
    port = 9090
    async with websockets.serve(handle_connection, host, port):
        print(f"ダミーサーバー起動完了")
        print(f"   ws://{host}:{port} で待機中...")
        await asyncio.Future()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        print("\nサーバーを終了しました。")
