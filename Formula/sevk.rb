class Sevk < Formula
  desc "Manage your email infrastructure from the terminal"
  homepage "https://sevk.io"
  version "1.2.0"
  license "MIT"

  depends_on "node"

  on_macos do
    depends_on arch: :arm64
    url "https://github.com/sevk-io/sevk-cli/releases/download/v#{version}/sevk-darwin-arm64.tar.gz"
    sha256 "53c256d462d5b0a4e8d432152e4a3f7f3fca918bbbdd2809b89ba0bf01e81718"
  end

  on_linux do
    on_arm do
      url "https://github.com/sevk-io/sevk-cli/releases/download/v#{version}/sevk-linux-arm64.tar.gz"
      sha256 "33ffd3de3bf10b61d3ddcad831bba7ce217f0c9b76fc38e6feed349ae977ad69"
    end
    on_intel do
      url "https://github.com/sevk-io/sevk-cli/releases/download/v#{version}/sevk-linux-x64.tar.gz"
      sha256 "0b5dc14448cf9cfa64718cf54e9b2ce347e795e9681c18575626fa7307200604"
    end
  end

  def install
    libexec.install "sevk", "package.json"
    bin.write_exec_script libexec/"sevk"
  end

  test do
    assert_match version.to_s, shell_output("#{bin}/sevk --version")
  end
end
