import java.awt.EventQueue;
import java.awt.Frame;

public class Start {
    public static void main(String[] args) throws Exception {
        EventQueue.invokeAndWait(() -> {
            Frame frame = new Frame("Two-JAR example");
            frame.add(new Marker());
            frame.setSize(320, 180);
            frame.setVisible(true);
        });
    }
}
