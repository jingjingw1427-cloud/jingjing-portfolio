#!/bin/bash
# ============================================================
#  双击这个文件 → 自动启动本地服务并打开浏览器
#  （不需要装任何东西，Mac 自带 python3）
# ============================================================

DIR="$(cd "$(dirname "$0")" && pwd)"

# 兼容两种放法：脚本和站点同级，或脚本在 portfolio 的上一级
if [ -f "$DIR/portfolio/index.html" ]; then
  ROOT="$DIR/portfolio"
elif [ -f "$DIR/index.html" ]; then
  ROOT="$DIR"
else
  echo "找不到 index.html，请把本文件和站点文件夹放在一起。"
  read -r -p "按回车键关闭…" _
  exit 1
fi

PORT=8956
cd "$ROOT" || exit 1

# 服务已经在跑就直接开浏览器，不重复起
if ! curl -s -o /dev/null --max-time 1 "http://127.0.0.1:$PORT/"; then
  nohup python3 -m http.server "$PORT" --bind 127.0.0.1 >/dev/null 2>&1 &
  sleep 1.5
fi

open "http://127.0.0.1:$PORT/"
