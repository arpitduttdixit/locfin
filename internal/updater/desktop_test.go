package updater

import (
	"context"
	"testing"
)

func TestDesktopInstallationSelection(t *testing.T) {
	assets := []GitHubAsset{
		{Name: "Locfin.exe"},
		{Name: "locfin-darwin-universal.tar.gz"},
		{Name: "checksums.txt"},
		{Name: "Locfin-Desktop.dmg"},
		{Name: "Locfin-Desktop-windows-arm64-setup.exe"},
		{Name: "locfin-desktop-linux-amd64.deb"},
	}
	for _, tc := range []struct{ os, arch, want string }{
		{"darwin", "arm64", "Locfin-Desktop.dmg"},
		{"darwin", "amd64", "Locfin-Desktop.dmg"},
		{"windows", "arm64", "Locfin-Desktop-windows-arm64-setup.exe"},
		{"linux", "amd64", "locfin-desktop-linux-amd64.deb"},
		{"windows", "amd64", ""},
	} {
		asset, checksums := SelectDesktopAsset(assets, tc.os, tc.arch)
		if checksums == nil {
			t.Fatal("missing manifest")
		}
		if tc.want == "" {
			if asset != nil {
				t.Fatal("fell back to server executable")
			}
			continue
		}
		if asset == nil || asset.Name != tc.want {
			t.Fatalf("%s/%s: wrong installer %v", tc.os, tc.arch, asset)
		}
	}
}

func TestDesktopNeverReplacesExecutable(t *testing.T) {
	s := NewDesktopService()
	info, err := s.CheckForUpdate(context.Background(), false, true)
	if err != nil || info.CanAutoUpdate || info.AutoUpdateError == "" {
		t.Fatalf("unsafe offline desktop policy: %+v %v", info, err)
	}
	// Must refuse before network requests or executable/filesystem mutation.
	s.client = nil
	if _, err := s.ApplyUpdate(context.Background(), nil); err == nil {
		t.Fatal("desktop attempted executable replacement")
	}
}
