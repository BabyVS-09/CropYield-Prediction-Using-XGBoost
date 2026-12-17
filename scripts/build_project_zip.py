import os
import zipfile

EXCLUDE_DIRS = {
    'node_modules',
    'dist',
    '.git',
    '.aistudio',
    'downloads',
}
EXCLUDE_FILES = {
    '.env',
    'CropYield_AI_Full_Project.zip',
}


def build_zip():
    root = os.getcwd()
    out_dir = os.path.join(root, 'public', 'downloads')
    os.makedirs(out_dir, exist_ok=True)
    zip_path = os.path.join(out_dir, 'CropYield_AI_Full_Project.zip')

    count = 0
    with zipfile.ZipFile(zip_path, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        for dirpath, dirnames, filenames in os.walk(root):
            dirnames[:] = sorted(d for d in dirnames if d not in EXCLUDE_DIRS)
            for fname in sorted(filenames):
                if fname in EXCLUDE_FILES:
                    continue
                abs_path = os.path.join(dirpath, fname)
                rel_path = os.path.relpath(abs_path, root)
                zf.write(abs_path, arcname=os.path.join('CropYield_AI', rel_path))
                count += 1

    size_mb = os.path.getsize(zip_path) / (1024 * 1024)
    print(f'Created {zip_path} with {count} files ({size_mb:.2f} MB)')


if __name__ == '__main__':
    build_zip()
