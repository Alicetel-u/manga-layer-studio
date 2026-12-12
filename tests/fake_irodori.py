"""Contract test double: emits a known WAV, does not synthesize speech."""
import argparse, pathlib, shutil
a=argparse.ArgumentParser();a.add_argument('--fixture',type=pathlib.Path,required=True);a.add_argument('--ref-wav');a.add_argument('--text',required=True);a.add_argument('--output-wav',type=pathlib.Path,required=True);p=a.parse_args()
assert p.text=='夜ふかし、バレた？'
shutil.copy(p.fixture,p.output_wav)
