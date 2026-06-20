import os
import re
import glob

files = [
    r"C:\Users\Admin\Downloads\QuickMeds\frontend\app\productDetails\index.tsx",
    r"C:\Users\Admin\Downloads\QuickMeds\frontend\app\categoryDetails\index.tsx",
    r"C:\Users\Admin\Downloads\QuickMeds\frontend\app\cart\checkout.tsx",
    r"C:\Users\Admin\Downloads\QuickMeds\frontend\app\search\index.tsx"
]

for file in files:
    if not os.path.exists(file):
        continue
    with open(file, 'r', encoding='utf-8') as f:
        content = f.read()

    new_content = re.sub(
        r'headerLeft:\s*\(\)\s*=>\s*<BackButton\s+customStyle=\{[^}]+\}\s*/>,?',
        'headerLeft: () => <BackButton customStyle={{ marginLeft: 0 }} />,',
        content
    )
    
    new_content = re.sub(
        r'headerLeft:\s*\(\)\s*=>\s*<BackButton\s+customStyle=\{\{\s*marginLeft:\s*0,\s*paddingHorizontal:\s*0\s*\}\}\s*/>,?',
        'headerLeft: () => <BackButton customStyle={{ marginLeft: 0 }} />,',
        new_content
    )
    
    new_content = re.sub(
        r'headerLeftContainerStyle:\s*\{\s*paddingLeft:\s*15,?\s*\},?',
        '',
        new_content
    )
    
    new_content = re.sub(
        r'headerLeftContainerStyle:\s*\{\s*paddingLeft:\s*15\s*\},?',
        '',
        new_content
    )

    if new_content != content:
        with open(file, 'w', encoding='utf-8') as f:
            f.write(new_content)
        print(f"Updated {file}")
