"""Render the park guide's existing bilingual voice for the three shows."""
import runpy
from pathlib import Path
import subprocess

tts = runpy.run_path(str(Path(__file__).with_name("qwen-voice.py")))
lines = {
    "dolphin": [
        ("欢迎来到海豚剧场！准备好了吗？", "Welcome to the dolphin show! Are you ready?"),
        ("看左边的圆环！", "Watch the hoop on the left!"),
        ("空中转一圈！", "A twist in the air!"),
        ("看水面上的球！", "Eyes on the ball!"),
        ("送给海豚们热烈的掌声吧！", "Let's hear it for our dolphins!"),
    ],
    "sealion": [
        ("欢迎来到海狮剧场！", "Welcome to the sea lion show!"),
        ("看，球稳稳地停在鼻尖上！", "Look! The ball balances on its nose!"),
        ("准备，穿环！", "Ready? Through the hoop!"),
        ("一起数，转了几圈？", "Count the spins with me!"),
        ("掌声送给海狮们！", "Let's clap for our sea lions!"),
    ],
    "beluga": [
        ("欢迎来到白鲸馆！", "Welcome to Beluga Hall!"),
        ("看，两只白鲸一起跳！", "Watch two belugas leap together!"),
        ("哇，水雾升起来啦！", "Wow, look at that spray!"),
        ("抬头看，白鲸要穿环啦！", "Look up! Here comes the hoop jump!"),
        ("两边的动作一样吗？", "Do both sides move together?"),
        ("挥挥手，和白鲸说再见吧！", "Wave goodbye to the belugas!"),
    ],
}
for n,lang in enumerate(("zh","en")):
    jobs = [(lang,"host",f"{key}-{i}","",line[n]) for key,group in lines.items() for i,line in enumerate(group)]
    todo = [j for j in jobs if not tts["path"](j).exists()]
    if todo:
        tts["render"](todo)
    base = tts["PARK"]/"assets/show-audio"/("en" if n else "")
    base.mkdir(parents=True,exist_ok=True)
    for job in jobs:
        src = tts["path"](job)
        subprocess.run(["ffmpeg","-loglevel","error","-y","-i",str(src),"-af",
            "silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.08,loudnorm=I=-16:TP=-2:LRA=9",
            "-ar","24000","-ac","1","-b:a","64k",str(base/(job[2]+".mp3"))],check=True)
