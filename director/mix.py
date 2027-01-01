"""Build the 48 kHz director mix. Run from any directory with Python 3 and ffmpeg."""
from pathlib import Path
from math import sin, pi, exp
import array, random, subprocess
root = Path(__file__).resolve().parent
rate = 48000
rng = random.Random(88)
mix = array.array('f', [0]) * (rate * 180)

def add(start, seconds, pan, sample):
    for i in range(int(rate * seconds)):
        l = 2 * (int(start * rate) + i)
        x = sample(i/rate)
        mix[l] += x * (1-pan)
        mix[l+1] += x * (1+pan)

# Offline version of core/audio.ts chirp, with left/right responses.
for start, hz, pan in [(0.66,2440,-.34),(1.36,3100,.47),(2.71,2230,-.3),(3.21,2930,.4),(41.86,2520,.25),(44.18,2300,-.36),(45.7,2820,.45)]:
    for j in range(rng.choice([2,3])):
        f = hz*rng.uniform(.9,1.12)
        phase = 0
        def tweet(t):
            global phase
            phase += 2*pi*f*(1.46**(t/.045) if t<.045 else 1.46*.56**((t-.045)/.045))/rate
            return .028*min(t/.014,exp(-62*(t-.014)))*sin(phase)
        add(start+j*.118,.12,pan,tweet)

# Two steam whistle calls, with a pressure rise, air hiss and short reflection.
for start, length, level in [(12.67,.44,.066),(13.26,.92,.062),(81.14,1.1,.084)]:
    for delay, k in [(0,1),(.152,.2),(.32,.095)]:
        phase = 0
        def whistle(t):
            global phase
            phase += 2*pi*(498-43*exp(-t*34)-15*exp((t-length)*9)+1.8*sin(t*28))/rate
            env=min(1,t/.075,(length-t)/.14)
            return level*k*env*(sin(phase)+.43*sin(phase*1.255)+.21*sin(phase*2.007)+.035*rng.uniform(-1,1))
        add(start+delay,length,delay-.12,whistle)

args=['ffmpeg','-loglevel','error','-y']
layers=[]
def cue(name,offset,duration,start,gain,fade=.5):
    i=len(layers)
    args.extend(['-ss',str(offset),'-t',str(duration),'-i',str(next((root/'audio').glob('music-'+name+'*.wav')))])
    layers.append(f'[{i}:a]highpass=f=60,volume={gain}dB,afade=t=in:d={min(fade,.25)},afade=t=out:st={duration-fade}:d={fade},adelay={round(start*1000)}:all=1[a{i}]')

# Two original themes. The second builds through the drop and resolves at the logo.
cue('90s',0,55.6,0,1,1.7)
cue('60s',23.65,36.35,53.65,2,1.1)
cue('25s',5,5.8,11.6,11)
cue('6s-0',0,6,11.2,18)
cue('25s',10.82,1.4,20.54,-8)
cue('25s',10.81,2.65,23.03,-7)
cue('6s-492',0,6,23.95,-6)
cue('25s',10.82,2.45,32.62,-8)
cue('6s-492',.5,2.7,33.4,-10)
cue('6s-492',1.9,4,49.88,-5)
cue('25s',10.81,2.8,57.3,-9)
cue('25s',10.75,4.35,63.23,-6)
cue('6s-f',.5,3.5,67.06,6)
cue('6s-f',0,6,71.4,9)
cue('25s',10.8,4,77.12,-10)
cue('6s-0',1,5,79.2,17)
cue('25s',5.2,4.5,80.6,10)
n=len(layers)
args.extend(['-f','f32le','-ar','48000','-ac','2','-i','pipe:0'])
layers.append(f'[{n}:a]apad=whole_dur=90[a{n}]')
layers.append(''.join(f'[a{i}]' for i in range(n+1))+f'amix=inputs={n+1}:normalize=0,volume=2dB,alimiter=limit=0.86:level=false:latency=true,atrim=end=90[out]')
subprocess.run(args+['-filter_complex',';'.join(layers),'-map','[out]','-ar','48000',str(root/'mix90.wav')],input=mix.tobytes(),check=True)
