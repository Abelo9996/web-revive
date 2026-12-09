import java.awt.Canvas;
import java.awt.Color;
import java.awt.Graphics;

public class Marker extends Canvas {
    @Override
    public void paint(Graphics graphics) {
        graphics.setColor(new Color(26, 147, 111));
        graphics.fillRect(16, 16, 256, 80);
        graphics.setColor(Color.WHITE);
        graphics.drawString("Both JARs loaded", 48, 60);
    }
}
