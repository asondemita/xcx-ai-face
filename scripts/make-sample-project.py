#!/usr/bin/env python3
"""Write projects/face-tracking.sb3, the sample project of the manual.

A red nose follows the nose of the face in the camera, and hides while no
face is found. The detected points are shown from the start, so the script
does not turn them on.

Usage: python3 scripts/make-sample-project.py [extension URL] [output file]
"""
import hashlib
import json
import os
import sys
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EXTENSION_URL = sys.argv[1] if len(sys.argv) > 1 else \
    'https://asondemita.github.io/xcx-ai-face/dist/aiFace.mjs'
OUTPUT = sys.argv[2] if len(sys.argv) > 2 else \
    os.path.join(ROOT, 'projects', 'face-tracking.sb3')

BACKDROP = ('<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360" '
            'viewBox="0 0 480 360"></svg>')
NOSE = ('<svg xmlns="http://www.w3.org/2000/svg" width="60" height="60" viewBox="0 0 60 60">'
        '<circle cx="30" cy="30" r="27" fill="#e53935" stroke="#b71c1c" stroke-width="3"/>'
        '<ellipse cx="21" cy="20" rx="8" ry="5" fill="#ffffff" opacity="0.7"/>'
        '</svg>')


def costume(name, svg, center):
    asset_id = hashlib.md5(svg.encode('utf-8')).hexdigest()
    return {
        'name': name,
        'bitmapResolution': 1,
        'dataFormat': 'svg',
        'assetId': asset_id,
        'md5ext': asset_id + '.svg',
        'rotationCenterX': center[0],
        'rotationCenterY': center[1]
    }, (asset_id + '.svg', svg)


def block(opcode, parent=None, next_=None, inputs=None, fields=None, **extra):
    data = {
        'opcode': opcode,
        'next': next_,
        'parent': parent,
        'inputs': inputs or {},
        'fields': fields or {},
        'shadow': False,
        'topLevel': False
    }
    data.update(extra)
    return data


def nose_position(blocks, name, axis, parent):
    """A 「顔の [鼻] の [axis]」 reporter with its menu shadow."""
    blocks[name] = block(
        'aiFace_facePosition', parent=parent,
        inputs={'PART': [1, name + '_part']},
        fields={'AXIS': [axis, None]})
    blocks[name + '_part'] = block(
        'aiFace_menu_facePartMenu', parent=name,
        fields={'facePartMenu': ['1', None]}, shadow=True)


blocks = {
    'flag': block('event_whenflagclicked', next_='start', topLevel=True, x=40, y=40),
    'start': block('aiFace_startDetection', parent='flag', next_='forever'),
    'forever': block('control_forever', parent='start',
                     inputs={'SUBSTACK': [2, 'if']}),
    'if': block('control_if_else', parent='forever', inputs={
        'CONDITION': [2, 'found'],
        'SUBSTACK': [2, 'show'],
        'SUBSTACK2': [2, 'hide']
    }),
    'found': block('aiFace_isFound', parent='if'),
    'show': block('looks_show', parent='if', next_='goto'),
    'goto': block('motion_gotoxy', parent='show', inputs={
        'X': [3, 'nose_x', [4, '0']],
        'Y': [3, 'nose_y', [4, '0']]
    }),
    'hide': block('looks_hide', parent='if')
}
nose_position(blocks, 'nose_x', 'x', 'goto')
nose_position(blocks, 'nose_y', 'y', 'goto')

backdrop, backdrop_file = costume('背景1', BACKDROP, (240, 180))
nose, nose_file = costume('赤い鼻', NOSE, (30, 30))

project = {
    'targets': [
        {
            'isStage': True,
            'name': 'Stage',
            'variables': {},
            'lists': {},
            'broadcasts': {},
            'blocks': {},
            'comments': {},
            'currentCostume': 0,
            'costumes': [backdrop],
            'sounds': [],
            'volume': 100,
            'layerOrder': 0,
            'tempo': 60,
            'videoTransparency': 50,
            'videoState': 'on',
            'textToSpeechLanguage': None
        },
        {
            'isStage': False,
            'name': '赤い鼻',
            'variables': {},
            'lists': {},
            'broadcasts': {},
            'blocks': blocks,
            'comments': {},
            'currentCostume': 0,
            'costumes': [nose],
            'sounds': [],
            'volume': 100,
            'layerOrder': 1,
            'visible': True,
            'x': 0,
            'y': 0,
            'size': 100,
            'direction': 90,
            'draggable': False,
            'rotationStyle': 'all around'
        }
    ],
    'monitors': [],
    'extensions': ['aiFace'],
    'extensionURLs': [['aiFace', EXTENSION_URL]],
    'meta': {'semver': '3.0.0', 'vm': '0.2.0', 'agent': ''}
}

os.makedirs(os.path.dirname(OUTPUT), exist_ok=True)
with zipfile.ZipFile(OUTPUT, 'w', zipfile.ZIP_DEFLATED) as archive:
    # Fixed dates keep the file identical from run to run.
    def write(name, text):
        archive.writestr(zipfile.ZipInfo(name, date_time=(2026, 1, 1, 0, 0, 0)), text)
    write('project.json', json.dumps(project, ensure_ascii=False))
    write(*backdrop_file)
    write(*nose_file)
print('wrote', OUTPUT)
