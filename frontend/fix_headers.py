import os
import re
import glob

app_dir = r"C:\Users\Admin\Downloads\QuickMeds\frontend\app\profile\*.tsx"

files = glob.glob(app_dir)

for file in files:
    with open(file, 'r', encoding='utf-8') as f:
        content = f.read()

    # Find the headerLeft: () => <BackButton ... /> and replace it
    # We want to replace it with: headerLeft: () => <BackButton customStyle={{ marginLeft: 0 }} />,
    # And we want to remove headerLeftContainerStyle completely
    
    # regex to match headerLeft: () => <BackButton ... />,
    new_content = re.sub(
        r'headerLeft:\s*\(\)\s*=>\s*<BackButton\s+customStyle=\{[^}]+\}\s*/>,?',
        'headerLeft: () => <BackButton customStyle={{ marginLeft: 0 }} />,',
        content
    )
    
    # Also handle multiline customStyle in AddAddress
    new_content = re.sub(
        r'headerLeft:\s*\(\)\s*=>\s*<BackButton\s+customStyle=\{\{\s*marginLeft:\s*0,\s*paddingHorizontal:\s*0\s*\}\}\s*/>,?',
        'headerLeft: () => <BackButton customStyle={{ marginLeft: 0 }} />,',
        new_content
    )
    
    # Remove headerLeftContainerStyle
    new_content = re.sub(
        r'headerLeftContainerStyle:\s*\{\s*paddingLeft:\s*15,?\s*\},?',
        '',
        new_content
    )
    
    # Remove one line version
    new_content = re.sub(
        r'headerLeftContainerStyle:\s*\{\s*paddingLeft:\s*15\s*\},?',
        '',
        new_content
    )

    if new_content != content:
        with open(file, 'w', encoding='utf-8') as f:
            f.write(new_content)
        print(f"Updated {file}")
